import { urbaneboltClient } from './urbanebolt.client.js';
import { logger } from '../../utils/logger.js';
import { ServiceabilityError } from '../../utils/error.js';

export class UrbaneboltPincodeValidator {
  /**
   * Validates serviceability for single order (both pickup and delivery pincodes).
   * Endpoint: GET /api/v1/location/pincodes/?pincodes=XXXX,YYYY
   */
  public static async validateSingle(pickup: string, delivery: string): Promise<boolean> {
    const pincodesStr = `${pickup.trim()},${delivery.trim()}`;
    const endpoint = `/location/pincodes/`;
    
    logger.info({ 
      message: 'Urbanebolt Pincode API Request', 
      endpoint,
      params: { pincodes: pincodesStr }
    });

    try {
      const axiosInstance = urbaneboltClient.getAxiosInstance();
      const response = await axiosInstance.get(endpoint, {
        params: { pincodes: pincodesStr }
      });

      logger.info({
        message: 'Urbanebolt Pincode API Response',
        status: response.status,
        data: response.data
      });

      const data = response.data;
      return this.parseServiceability(data, pickup, delivery);
    } catch (err: any) {
      logger.error({
        message: 'Failed to validate single pincode serviceability',
        pickup,
        delivery,
        error: err.message
      });
      // In case of integration error, fail closed to prevent creating un-serviceable manifests
      throw new ServiceabilityError(
        `Serviceability check failed: ${err.message}`,
        { pickup, delivery }
      );
    }
  }

  /**
   * Fetches all serviceable pincodes using the Bulk API and returns serviceability mapping.
   * Endpoint: GET /api/v1/location/pincodes/?type=ex
   */
  public static async fetchBulkServiceable(deliveryPincodes: string[]): Promise<Map<string, boolean>> {
    logger.info({ message: 'Fetching bulk pincodes serviceability from UAT' });
    const serviceabilityMap = new Map<string, boolean>();

    try {
      const axiosInstance = urbaneboltClient.getAxiosInstance();
      const response = await axiosInstance.get(`/location/pincodes/`, {
        params: { type: 'ex' }
      });

      const responseData = response.data;
      
      // Urbanebolt wraps the array in a `data` property
      let dataArray = responseData;
      if (responseData && Array.isArray(responseData.data)) {
        dataArray = responseData.data;
      }

      // Handle array of strings/objects, or direct dictionary mapping
      const serviceableSet = new Set<string>();
      if (Array.isArray(dataArray)) {
        for (const item of dataArray) {
          if (typeof item === 'string') {
            serviceableSet.add(item.trim());
          } else if (item && typeof item === 'object') {
            const pincode = item.pincode || item.zipcode || item.pin;
            const isServiceable = item.isActive === true || item.serviceable === true || item.status === 'active' || item.active === true || item.is_serviceable !== false;
            if (pincode && isServiceable) {
              serviceableSet.add(String(pincode).trim());
            }
          }
        }
      } else if (responseData && typeof responseData === 'object') {
        // If data is a dictionary mapping zip -> bool/status
        for (const [key, value] of Object.entries(responseData)) {
          if (value === true || (value && typeof value === 'object' && (value as any).serviceable === true)) {
            serviceableSet.add(key.trim());
          }
        }
      }

      // Populate response map for requested pincodes
      for (const pin of deliveryPincodes) {
        const normalizedPin = pin.trim();
        serviceabilityMap.set(normalizedPin, serviceableSet.has(normalizedPin));
      }

      return serviceabilityMap;
    } catch (err: any) {
      logger.error({
        message: 'Failed to fetch bulk pincode serviceability',
        error: err.message
      });
      // Fallback: populate all as false if bulk call fails
      for (const pin of deliveryPincodes) {
        serviceabilityMap.set(pin, false);
      }
      return serviceabilityMap;
    }
  }

  /**
   * Parses various possible API response structures for pincode serviceability checks.
   */
  private static parseServiceability(responseData: any, pickup: string, delivery: string): boolean {
    const serviceableSet = new Set<string>();

    const normPickup = pickup.trim();
    const normDelivery = delivery.trim();

    // Urbanebolt API returns {"status": "Success", "data": [...]}
    let dataArray = responseData;
    if (responseData && Array.isArray(responseData.data)) {
      dataArray = responseData.data;
    }

    if (Array.isArray(dataArray)) {
      for (const item of dataArray) {
        if (item && typeof item === 'object') {
          const pincodeVal = String(item.pincode || item.zip || item.zipcode || '').trim();
          // Check for isActive, true, active, etc.
          const isServiceable = item.isActive === true || item.serviceable === true || item.active === true || item.status === 'active' || item.is_serviceable !== false;
          if (pincodeVal && isServiceable) {
            serviceableSet.add(pincodeVal);
          }
        } else if (typeof item === 'string') {
          serviceableSet.add(item.trim());
        }
      }
    } else if (responseData && typeof responseData === 'object') {
      // If returning object mapping key to details
      for (const [key, val] of Object.entries(responseData)) {
        if (val === true || (val && typeof val === 'object' && (val as any).serviceable === true)) {
          serviceableSet.add(key.trim());
        }
      }
    }

    // In case UAT returns only serviceable items, both pincodes must be present in the set
    return serviceableSet.has(normPickup) && serviceableSet.has(normDelivery);
  }
}
