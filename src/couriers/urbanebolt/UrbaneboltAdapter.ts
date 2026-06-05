import { CourierProvider, CreateCourierOrderDTO, CourierOrderResponse, CourierTrackingResponse, CourierCancelResponse } from '../CourierProvider.js';
import { urbaneboltClient } from './urbanebolt.client.js';
import { UrbaneboltMapper } from './urbanebolt.mapper.js';
import { UrbaneboltPincodeValidator } from './urbanebolt.pincode.js';

export class UrbaneboltAdapter implements CourierProvider {
  /**
   * Checks serviceability for pickup & delivery pincodes.
   */
  async checkServiceability(pickupPincode: string, deliveryPincode: string): Promise<boolean> {
    return UrbaneboltPincodeValidator.validateSingle(pickupPincode, deliveryPincode);
  }

  /**
   * Checks serviceability for a batch of pincodes.
   */
  async checkBulkServiceability(pincodes: string[]): Promise<Map<string, boolean>> {
    return UrbaneboltPincodeValidator.fetchBulkServiceable(pincodes);
  }

  /**
   * Creates an order/shipment.
   */
  async createOrder(orderData: CreateCourierOrderDTO): Promise<CourierOrderResponse> {
    const axiosInstance = urbaneboltClient.getAxiosInstance();
    const payload = UrbaneboltMapper.toManifestPayload(orderData);

    const response = await axiosInstance.post('/services/manifest/', payload);
    return UrbaneboltMapper.toOrderResponse(payload, response.data);
  }

  /**
   * Tracks an order/shipment by its tracking AWB number.
   */
  async trackOrder(trackingId: string): Promise<CourierTrackingResponse> {
    const axiosInstance = urbaneboltClient.getAxiosInstance();
    const response = await axiosInstance.get('/services/tracking-pub/', {
      params: { awb: trackingId }
    });
    return UrbaneboltMapper.toTrackingResponse(response.data);
  }

  /**
   * Cancels a shipment by AWB number.
   */
  async cancelOrder(trackingId: string): Promise<CourierCancelResponse> {
    const axiosInstance = urbaneboltClient.getAxiosInstance();
    const response = await axiosInstance.post('/services/cancel/', {
      awbs: trackingId
    });
    return UrbaneboltMapper.toCancelResponse(response.data);
  }
}
