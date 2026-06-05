import { Order, IOrder } from '../models/orderModel.js';
import { TrackingHistory, ITrackingHistory } from '../models/trackingHistoryModel.js';
import { Counter } from '../models/counterModel.js';

export class OrderRepository {
  /**
   * Retrieves the next atomic sequence value for a given sequence name
   */
  async getNextSequenceValue(sequenceName: string): Promise<number> {
    const sequenceDocument = await Counter.findByIdAndUpdate(
      sequenceName,
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    return sequenceDocument.seq;
  }
  /**
   * Finds an order by its customer-provided orderNumber
   */
  async findByOrderNumber(orderNumber: string): Promise<IOrder | null> {
    return Order.findOne({ orderNumber: orderNumber }).exec();
  }

  /**
   * Finds an order by the internal unique orderId
   */
  async findByInternalOrderId(orderId: string): Promise<IOrder | null> {
    return Order.findOne({ orderId: orderId }).exec();
  }

  /**
   * Finds an order by awbNumber
   */
  async findByTrackingId(trackingId: string): Promise<IOrder | null> {
    return Order.findOne({ awbNumber: trackingId }).exec();
  }

  /**
   * Persists a new order in the database
   */
  async create(orderData: Partial<IOrder>): Promise<IOrder> {
    const order = new Order(orderData);
    return order.save();
  }

  /**
   * Updates an existing order
   */
  async update(orderId: string, updateData: Partial<IOrder>): Promise<IOrder | null> {
    return Order.findOneAndUpdate(
      { orderId: orderId },
      { $set: updateData },
      { new: true }
    ).exec();
  }

  /**
   * Inserts an append-only tracking history update
   */
  async addTrackingHistory(historyData: {
    orderId: string;
    awbNumber?: string;
    status: string;
    raw_payload: Record<string, any>;
  }): Promise<ITrackingHistory> {
    const history = new TrackingHistory(historyData);
    return history.save();
  }
}

