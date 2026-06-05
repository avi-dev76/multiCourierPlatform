import { Schema, model, Document } from 'mongoose';

export interface IOrder extends Document {
  courier_partner: string;
  customerCode?: string;
  orderId: string;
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
  
  routeCode?: string;
  shippingLabel?: string;

  status: string;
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

  awbNumber?: string;
  courier_request_payload?: Record<string, any>;
  courier_response_payload?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    courier_partner: { type: String, required: true, index: true },
    customerCode: { type: String },
    orderId: { type: String, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    
    declaredValue: { type: Number, required: true },
    itemDescription: { type: String },
    collectableValue: { type: Number, required: true },
    height: { type: Number, required: true },
    length: { type: Number, required: true },
    pieces: { type: Number, default: 1 },
    weight: { type: Number, required: true },
    breadth: { type: Number, required: true },
    serviceType: { type: String },
    payMode: { type: String, enum: ['COD', 'PPD'], required: true },

    rtnCity: { type: String },
    rtnName: { type: String },
    consCity: { type: String, required: true },
    consName: { type: String, required: true },
    rtnEmail: { type: String },
    rtnState: { type: String },
    shprCity: { type: String, required: true },
    shprName: { type: String, required: true },
    consEmail: { type: String, required: true },
    consState: { type: String, required: true },
    rtnMobile: { type: Number },
    shprEmail: { type: String, required: true },
    shprState: { type: String, required: true },
    consMobile: { type: Number, required: true },
    rtnAddress: { type: String },
    rtnAddressType: { type: String },
    rtnCountry: { type: String },
    rtnPincode: { type: Number },
    
    routeCode: { type: String },
    shippingLabel: { type: String },

    consAddressType: { type: String },
    consCountry: { type: String, required: true },
    consPincode: { type: Number, required: true },
    
    invoiceNumber: { type: String },
    invoiceDate: { type: String },
    shprAddress: { type: String, required: true },
    shprAddressType: { type: String },
    shprCountry: { type: String, required: true },
    shprPincode: { type: Number, required: true },
    invoiceValue: { type: Number },
    itemQuantity: { type: Number, default: 1 },

    status: {
      type: String,
      required: true,
      default: 'PENDING',
      index: true
    },
    awbNumber: { type: String, index: true },
    courier_request_payload: { type: Schema.Types.Mixed },
    courier_response_payload: { type: Schema.Types.Mixed }
  },
  {
    timestamps: true
  }
);

export const Order = model<IOrder>('Order', OrderSchema);
