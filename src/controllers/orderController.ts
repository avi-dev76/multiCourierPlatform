import { Request, Response, NextFunction } from 'express';
import { OrderService } from '../services/orderService.js';
import { ValidationError } from '../utils/error.js';

export class OrderController {
  constructor(private orderService: OrderService) {}

  /**
   * Validates unified order input payload against schema.
   */
  private validateOrderInput(body: any): void {
    const requiredStrings: string[] = [
      'orderNumber', 'courier_partner',
      // Consignee
      'consName', 'consEmail', 'consAddress',
      'consCity', 'consState', 'consCountry',
      // Shipper
      'shprName', 'shprEmail', 'shprAddress',
      'shprCity', 'shprState', 'shprCountry',
    ];
    for (const field of requiredStrings) {
      if (!body[field] || typeof body[field] !== 'string' || body[field].trim() === '') {
        throw new ValidationError(`Field '${field}' is required and must be a non-empty string.`);
      }
    }

    const requiredContacts: string[] = ['consMobile', 'shprMobile', 'consPincode', 'shprPincode'];
    for (const field of requiredContacts) {
      if (body[field] === undefined || body[field] === null || String(body[field]).trim() === '') {
        throw new ValidationError(`Field '${field}' is required.`);
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for (const emailField of ['consEmail', 'shprEmail']) {
      if (!emailRegex.test(body[emailField])) {
        throw new ValidationError(`Field '${emailField}' must be a valid email address.`);
      }
    }

    const requiredNumbers: string[] = ['weight', 'length', 'breadth', 'height', 'declaredValue', 'collectableValue'];
    for (const field of requiredNumbers) {
      const val = Number(body[field]);
      if (body[field] === undefined || body[field] === null || isNaN(val) || val < 0) {
        throw new ValidationError(`Field '${field}' is required and must be a non-negative number.`);
      }
    }

    const validPayModes = ['COD', 'PPD'];
    if (!body.payMode || !validPayModes.includes(body.payMode)) {
      throw new ValidationError(`Field 'payMode' is required and must be one of: ${validPayModes.join(', ')}.`);
    }
  }

  /**
   * Create a single order
   * POST /api/v1/orders
   */
  createOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      this.validateOrderInput(req.body);
      const result = await this.orderService.createOrder(req.body);
      const statusCode = result.isDuplicate ? 200 : 201;
      res.status(statusCode).json({
        success: true,
        data: {
          orderId: result.order.orderId,
          awbNumber: result.order.awbNumber,
          routeCode: result.order.routeCode,
          shippingLabel: result.order.shippingLabel,
          status: result.order.status
        },
        is_duplicate: result.isDuplicate,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Create multiple orders in bulk
   * POST /api/v1/orders/bulk
   */
  createBulkOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orders } = req.body;
      if (!orders || !Array.isArray(orders)) {
        throw new ValidationError("Request body must contain an 'orders' array.");
      }
      if (orders.length === 0) {
        throw new ValidationError("The 'orders' array cannot be empty.");
      }
      if (orders.length > 100) {
        throw new ValidationError("The maximum size for bulk order requests is 100.");
      }
      for (const [index, order] of orders.entries()) {
        try {
          this.validateOrderInput(order);
        } catch (err: any) {
          throw new ValidationError(`Validation failed at index ${index}: ${err.message}`);
        }
      }

      const bulkResult = await this.orderService.createBulkOrders(orders);
      const statusCode = bulkResult.failure_count === bulkResult.total ? 400 : 207;
      res.status(statusCode).json({
        success: bulkResult.failure_count < bulkResult.total,
        data: bulkResult,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Track an order by its internal order ID
   * GET /api/v1/orders/:orderId/track
   */
  trackOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orderId } = req.params;
      if (!orderId) throw new ValidationError("Parameter 'orderId' is required.");
      const result = await this.orderService.trackOrder(orderId);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Cancel an order by its internal order ID
   * POST /api/v1/orders/:orderId/cancel
   */
  cancelOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orderId } = req.params;
      if (!orderId) throw new ValidationError("Parameter 'orderId' is required.");
      const result = await this.orderService.cancelOrder(orderId);
      
      const cancelDetails = result.courier_response_payload?.cancellation_details || {};

      res.status(200).json({
        success: true,
        message: `Order '${orderId}' was successfully cancelled.`,
        successResponse: cancelDetails.successResponse || [],
        failureResponse: cancelDetails.failureResponse || []
      });
    } catch (error) {
      next(error);
    }
  };
}
