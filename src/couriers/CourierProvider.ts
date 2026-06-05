export interface CreateCourierOrderDTO {
  customerCode?: string;
  orderNumber: string;
  declaredValue: number;
  itemDescription?: string;
  collectableValue: number;
  height: number;
  length: number;
  pieces?: number;
  weight: number;
  breadth: number;
  serviceType?: string;
  payMode: 'COD' | 'PPD';

  rtnCity?: string;
  rtnName?: string;
  consCity: string;
  consName: string;
  rtnEmail?: string;
  rtnState?: string;
  shprCity: string;
  shprName: string;
  consEmail: string;
  consState: string;
  rtnMobile?: number;
  shprEmail: string;
  shprState: string;
  consMobile: number;
  rtnAddress?: string;
  rtnAddressType?: string;
  rtnCountry?: string;
  rtnPincode?: number;
  shprMobile: number;
  consAddress: string;
  consAddressType?: string;
  consCountry: string;
  consPincode: number;
  
  invoiceNumber?: string;
  invoiceDate?: string;
  shprAddress: string;
  shprAddressType?: string;
  shprCountry: string;
  shprPincode: number;
  invoiceValue?: number;
  itemQuantity?: number;
}

export interface CourierOrderResponse {
  trackingId: string;
  status: string;
  routeCode?: string;
  shippingLabel?: string;
  rawRequest: any;
  rawResponse: any;
}

export interface CourierTrackingResponse {
  status: string;
  rawResponse: any;
}

export interface CourierCancelResponse {
  success: boolean;
  status: string;
  rawResponse: any;
}

export interface CourierProvider {
  createOrder(orderData: CreateCourierOrderDTO): Promise<CourierOrderResponse>;
  trackOrder(trackingId: string): Promise<CourierTrackingResponse>;
  cancelOrder(trackingId: string): Promise<CourierCancelResponse>;
  checkServiceability(pickupPincode: string, deliveryPincode: string): Promise<boolean>;
  checkBulkServiceability(pincodes: string[]): Promise<Map<string, boolean>>;
}
