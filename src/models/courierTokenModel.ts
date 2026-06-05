import { Schema, model, Document } from 'mongoose';

export interface ICourierToken extends Document {
  courier: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CourierTokenSchema = new Schema<ICourierToken>(
  {
    courier: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    token: {
      type: String,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true
  }
);

export const CourierToken = model<ICourierToken>('CourierToken', CourierTokenSchema);
