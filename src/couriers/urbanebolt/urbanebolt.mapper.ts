import { CreateCourierOrderDTO, CourierOrderResponse, CourierTrackingResponse, CourierCancelResponse } from '../CourierProvider.js';
import { CourierIntegrationError } from '../../utils/error.js';

export class UrbaneboltMapper {
  /**
   * Maps internal DTO to UrbaneBolt specific manifest item format.
   */
  public static toManifestPayload(dto: CreateCourierOrderDTO): any[] {
    const item = {
      ...dto,
      customerCode: dto.customerCode || 'UEBCUS0008', // UAT customer code fallback
      serviceType: dto.serviceType || 'SDD',
      itemQuantity: dto.itemQuantity || 1,
      invoiceDate: dto.invoiceDate || new Date().toISOString().split('T')[0],
      pieces: dto.pieces || 1,
      itemDescription: dto.itemDescription || 'GOODS',
    };

    return [item];
  }

  public static toOrderResponse(rawRequest: any, rawResponse: any): CourierOrderResponse {
    // Handle application-level errors returned with HTTP 200
    if (rawResponse && rawResponse.errorResponse && rawResponse.errorResponse.length > 0) {
      const firstError = rawResponse.errorResponse[0];
      const message = firstError.message || 'Unknown courier error';
      // Throw integration error to be caught by the Express error handler and shown to the customer
      throw new CourierIntegrationError(
        `Order creation failed: ${message}`,
        rawResponse.errorResponse,
        400
      );
    }

    const successArray = rawResponse?.successResponse || [];
    const firstResult = successArray.length > 0 
      ? successArray[0] 
      : (Array.isArray(rawResponse) ? rawResponse[0] : rawResponse) || {};

    const trackingId = firstResult.awbNumber || firstResult.awb || firstResult.orderNumber || '';
    const status = firstResult.status || 'BOOKED';
    const routeCode = firstResult.routeCode || '';
    const shippingLabel = firstResult.shippingLabel || '';

    return {
      trackingId: String(trackingId),
      status: this.mapStatus(status),
      routeCode,
      shippingLabel,
      rawRequest,
      rawResponse
    };
  }

  /**
   * Maps Urbanebolt raw tracking updates to normalized tracking response.
   */
  public static toTrackingResponse(rawResponse: any): CourierTrackingResponse {
    const data = rawResponse?.data || {};
    const statusStr = data.currentStatusCodeDescription || rawResponse.status || 'UNKNOWN';

    return {
      status: this.mapStatus(statusStr),
      rawResponse
    };
  }

  /**
   * Maps Urbanebolt cancellation response to CourierCancelResponse.
   */
  public static toCancelResponse(rawResponse: any): CourierCancelResponse {
    let success = false;

    if (rawResponse.successResponse && rawResponse.successResponse.length > 0) {
      success = true;
    } else if (rawResponse.status === 'Success' || rawResponse.status === 'Cancelled') {
      success = true;
    } else if (rawResponse.success) {
      success = true;
    }

    return {
      success,
      status: 'CANCELLED',
      rawResponse
    };
  }

  /**
   * Maps Urbanebolt raw status strings to platform-normalized statuses.
   */
  public static mapStatus(status: string): string {
    const normalized = status.toUpperCase().replace(/[\s-]/g, '_');
    switch (normalized) {
      case 'PENDING':
      case 'BOOKED':
      case 'CREATED':
      case 'MANIFESTED':
      case 'SHIPMENT_MANIFESTED':
      case 'SUCCESS':
        return 'CREATED';
      case 'PICKED_UP':
      case 'IN_TRANSIT':
      case 'OUT_FOR_DELIVERY':
        return 'IN_TRANSIT';
      case 'DELIVERED':
      case 'COMPLETED':
        return 'DELIVERED';
      case 'CANCELLED':
      case 'CANCELLATION_REQUESTED':
        return 'CANCELLED';
      case 'UNDELIVERED':
      case 'NDR':
      case 'RTO':
      case 'FAILED':
      case 'RETURNED':
        return 'FAILED';
      default:
        return 'UNKNOWN';
    }
  }
}
