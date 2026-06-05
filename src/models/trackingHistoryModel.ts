import { Schema, model, Document } from 'mongoose';

export interface ITrackingHistory extends Document {
  orderId: string;
  awbNumber?: string;
  status: string;
  raw_payload: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const TrackingHistorySchema = new Schema<ITrackingHistory>(
  {
    orderId: {
      type: String,
      required: true,
      index: true
    },
    awbNumber: {
      type: String,
      index: true
    },
    status: {
      type: String,
      required: true,
      index: true
    },
    raw_payload: {
      type: Schema.Types.Mixed,
      required: true
    }
  },
  {
    timestamps: true
  }
);

export const TrackingHistory = model<ITrackingHistory>('TrackingHistory', TrackingHistorySchema);
