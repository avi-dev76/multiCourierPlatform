import { CourierProvider } from './CourierProvider.js';
import { UnsupportedCourierError } from '../utils/error.js';
import { UrbaneboltAdapter } from './urbanebolt/UrbaneboltAdapter.js';

export class CourierRouter {
  private static providers: Map<string, () => CourierProvider> = new Map([
    ['urbanebolt', () => new UrbaneboltAdapter()]
  ]);

  /**
   * Resolves the appropriate CourierProvider adapter dynamically.
   */
  public static getCourier(courierName: string): CourierProvider {
    if (!courierName) {
      throw new UnsupportedCourierError(
        'Courier partner name is required.',
        { supportedCouriers: Array.from(this.providers.keys()) }
      );
    }

    const normalized = courierName.toLowerCase().trim();
    const providerFactory = this.providers.get(normalized);

    if (!providerFactory) {
      throw new UnsupportedCourierError(
        `Courier partner '${courierName}' is not supported.`
      );
    }

    return providerFactory();
  }

  /**
   * Registers a new CourierProvider dynamically (helpful for extensibility/testing)
   */
  public static registerCourier(name: string, factory: () => CourierProvider): void {
    this.providers.set(name.toLowerCase().trim(), factory);
  }
}
