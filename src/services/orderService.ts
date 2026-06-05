import { OrderRepository } from '../repositories/orderRepository.js';
import { CourierRouter } from '../couriers/CourierRouter.js';
import { CreateCourierOrderDTO } from '../couriers/CourierProvider.js';
import { retryWithBackoff } from '../utils/retry.js';
import { NotFoundError, ServiceabilityError, ConflictError, AppError, ErrorCode } from '../utils/error.js';
import { logger } from '../utils/logger.js';

export interface CreateOrderInput extends CreateCourierOrderDTO {
  courier_partner: string;
}

export class OrderService {
  constructor(private orderRepository: OrderRepository) {}

  /**
   * Creates a single shipping order with courier partner integration & pincode check
   */
  async createOrder(input: CreateOrderInput) {
    // 1. Idempotency Check
    const existingOrder = await this.orderRepository.findByOrderNumber(input.orderNumber);
    if (existingOrder) {
      logger.info({ message: 'Idempotent order request detected', orderNumber: input.orderNumber });
      return {
        isDuplicate: true,
        order: existingOrder
      };
    }

    // 2. Resolve courier strategy
    const courierName = input.courier_partner;
    const courier = CourierRouter.getCourier(courierName);

    // 3. Pincode validation (MANDATORY)
    const isServiceable = await courier.checkServiceability(
      String(input.shprPincode),
      String(input.consPincode)
    );

    if (!isServiceable) {
      logger.error({
        message: 'Order creation rejected due to pincode unserviceability',
        orderNumber: input.orderNumber,
        shprPincode: input.shprPincode,
        consPincode: input.consPincode,
        courier_partner: courierName
      });
      throw new ServiceabilityError(
        `One of the pincodes (shipper: ${input.shprPincode}, customer: ${input.consPincode}) is not serviceable.`
      );
    }

    // 4. Generate Internal Order ID and Pre-persist order as PENDING
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const seq = await this.orderRepository.getNextSequenceValue(`order_sequence_${dateStr}`);
    const generatedOrderId = `MCP-${dateStr}-${String(seq).padStart(6, '0')}`;

    const orderData: any = {
      ...input,
      orderId: generatedOrderId,
      status: 'PENDING'
    };
    const order = await this.orderRepository.create(orderData);

    const courierDTO: CreateCourierOrderDTO = { ...input };

    try {
      // 5. Invoke courier with retry backoff (automatic retry is also handled in Axios interceptor)
      const courierResult = await retryWithBackoff(
        () => courier.createOrder(courierDTO),
        3,
        1000,
        2
      );

      // 6. Update order details on success
      const updatedOrder = await this.orderRepository.update(generatedOrderId, {
        status: courierResult.status,
        awbNumber: courierResult.trackingId,
        routeCode: courierResult.routeCode,
        shippingLabel: courierResult.shippingLabel,
        courier_request_payload: courierResult.rawRequest,
        courier_response_payload: courierResult.rawResponse
      });

      // Record tracking history (append-only)
      await this.orderRepository.addTrackingHistory({
        orderId: generatedOrderId,
        awbNumber: courierResult.trackingId,
        status: courierResult.status,
        raw_payload: courierResult.rawResponse
      });

      return {
        isDuplicate: false,
        order: updatedOrder!
      };
    } catch (error: any) {
      logger.error({
        message: 'Courier order integration failed',
        orderNumber: input.orderNumber,
        courier_partner: courierName,
        error: error.message,
        stack: error.stack
      });

      // Update local database record to FAILED
      await this.orderRepository.update(generatedOrderId, {
        status: 'FAILED',
        courier_response_payload: { error: error.message || 'Courier API failure' }
      });

      // Record tracking history for audit
      await this.orderRepository.addTrackingHistory({
        orderId: generatedOrderId,
        status: 'FAILED',
        raw_payload: { error: error.message || 'Courier API failure' }
      });

      throw error;
    }
  }

  /**
   * Tracks shipping status
   */
  async trackOrder(orderId: string) {
    const order = await this.orderRepository.findByInternalOrderId(orderId);
    if (!order) {
      throw new NotFoundError(`Order with orderId '${orderId}' not found`);
    }

    if (!order.awbNumber) {
      return { orderId: order.orderId, status: order.status };
    }

    const courier = CourierRouter.getCourier(order.courier_partner);

    try {
      const trackingResult = await courier.trackOrder(order.awbNumber);

      const updatedOrder = await this.orderRepository.update(orderId, {
        status: trackingResult.status,
        courier_response_payload: {
          ...order.courier_response_payload,
          latest_tracking: trackingResult.rawResponse
        }
      });

      // Append status updates to tracking history
      await this.orderRepository.addTrackingHistory({
        orderId: orderId,
        awbNumber: order.awbNumber,
        status: trackingResult.status,
        raw_payload: trackingResult.rawResponse
      });

      return {
        orderId: updatedOrder!.orderId,
        status: updatedOrder!.status,
        awbNumber: updatedOrder!.awbNumber,
        courier_status_details: trackingResult.rawResponse
      };
    } catch (error: any) {
      logger.error({
        message: 'Tracking update failed',
        orderId,
        courier_partner: order.courier_partner,
        error: error.message,
        stack: error.stack
      });
      // Return cached/stale DB status on integration failure rather than breaking the request
      return {
        orderId: order.orderId,
        status: order.status,
        awbNumber: order.awbNumber,
        warning: 'Failed to retrieve real-time tracking from courier partner. Returning cached status.'
      };
    }
  }

  /**
   * Cancels shipping order
   */
  async cancelOrder(orderId: string) {
    const order = await this.orderRepository.findByInternalOrderId(orderId);
    if (!order) {
      throw new NotFoundError(`Order with orderId '${orderId}' not found`);
    }

    if (order.status === 'CANCELLED') {
      return order;
    }

    if (!order.awbNumber) {
      // Order was never booked successfully with the partner
      const updated = await this.orderRepository.update(orderId, { status: 'CANCELLED' });
      await this.orderRepository.addTrackingHistory({
        orderId: orderId,
        status: 'CANCELLED',
        raw_payload: { info: 'Cancelled locally before manifest' }
      });
      return updated!;
    }

    const courier = CourierRouter.getCourier(order.courier_partner);
    const cancelResult = await courier.cancelOrder(order.awbNumber);

    if (cancelResult.success) {
      const updated = await this.orderRepository.update(orderId, {
        status: 'CANCELLED',
        courier_response_payload: {
          ...order.courier_response_payload,
          cancellation_details: cancelResult.rawResponse
        }
      });

      // Record cancellation event in history
      await this.orderRepository.addTrackingHistory({
        orderId: orderId,
        awbNumber: order.awbNumber,
        status: 'CANCELLED',
        raw_payload: cancelResult.rawResponse
      });

      return updated!;
    } else {
      throw new AppError('Courier partner rejected cancellation request.', 400, ErrorCode.COURIER_INTEGRATION_ERROR);
    }
  }

  /**
   * Processes multiple order requests concurrently (up to 100) using Promise.allSettled()
   */
  async createBulkOrders(orders: CreateOrderInput[]) {
    if (orders.length > 100) {
      throw new ServiceabilityError('Bulk order limit exceeded. Maximum 100 orders allowed per request.');
    }

    // Step 1: Collect unique pincodes for bulk serviceability checking (delivery only or shipper+delivery)
    const courierGroups = new Map<string, Set<string>>();
    for (const ord of orders) {
      const partner = ord.courier_partner.toLowerCase().trim();
      if (!courierGroups.has(partner)) {
        courierGroups.set(partner, new Set<string>());
      }
      courierGroups.get(partner)!.add(String(ord.consPincode).trim());
      courierGroups.get(partner)!.add(String(ord.shprPincode).trim());
    }

    // Step 2: Fetch pincode serviceability maps per courier partner ONCE
    const serviceabilityCache = new Map<string, Map<string, boolean>>();
    for (const [courierName, pins] of courierGroups.entries()) {
      try {
        const courier = CourierRouter.getCourier(courierName);
        const map = await courier.checkBulkServiceability(Array.from(pins));
        serviceabilityCache.set(courierName, map);
      } catch (err: any) {
        logger.error({
          message: 'Bulk pincode cache prefetch failed for courier',
          courier: courierName,
          error: err.message
        });
        // Fallback: Empty map so all orders for this partner fail early
        serviceabilityCache.set(courierName, new Map<string, boolean>());
      }
    }

    // Step 3: Concurrently manifest the orders using Promise.allSettled()
    const results = await Promise.allSettled(
      orders.map(async (orderData) => {
        const partner = orderData.courier_partner.toLowerCase().trim();
        const pinCache = serviceabilityCache.get(partner);

        const deliveryPin = String(orderData.consPincode).trim();
        const shipperPin = String(orderData.shprPincode).trim();

        const isDeliveryServiceable = pinCache?.get(deliveryPin) ?? false;
        const isShipperServiceable = pinCache?.get(shipperPin) ?? false;

        // Pincode validation fail early check
        if (!isDeliveryServiceable || !isShipperServiceable) {
          throw new ServiceabilityError(
            `One of the pincodes (shipper: ${shipperPin}, customer: ${deliveryPin}) is not serviceable.`
          );
        }

        // Call standard single order manifest creation logic
        return this.createOrder(orderData);
      })
    );

    // Step 4: Map Promise outcomes into senior-ready format
    const resultsPayload = results.map((res, index) => {
      const originalInput = orders[index];
      if (res.status === 'fulfilled') {
        const value = res.value;
        return {
          orderId: value.order.orderId,
          success: true,
          status: value.order.status,
          awbNumber: value.order.awbNumber,
          routeCode: value.order.routeCode,
          shippingLabel: value.order.shippingLabel,
          is_duplicate: value.isDuplicate
        };
      } else {
        const reason = res.reason;
        logger.error({
          message: 'Bulk order processing failure on individual manifest item',
          orderNumber: originalInput.orderNumber,
          error: reason.message
        });
        return {
          orderNumber: originalInput.orderNumber,
          success: false,
          error: reason.message || 'Internal processing error'
        };
      }
    });

    const successCount = resultsPayload.filter((r) => r.success).length;
    const failureCount = resultsPayload.length - successCount;

    return {
      total: orders.length,
      success_count: successCount,
      failure_count: failureCount,
      results: resultsPayload
    };
  }
}
