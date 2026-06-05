import assert from 'assert';
import { CourierRouter } from '../src/couriers/CourierRouter.js';
import { CourierProvider, CreateCourierOrderDTO, CourierOrderResponse, CourierTrackingResponse, CourierCancelResponse } from '../src/couriers/CourierProvider.js';
import { OrderService } from '../src/services/orderService.js';
import { OrderRepository } from '../src/repositories/orderRepository.js';

// Define a test Mock adapter inside the test
class MockCourierAdapter implements CourierProvider {
  async checkServiceability(pickupPincode: string, deliveryPincode: string): Promise<boolean> {
    // Mock: only reject if pin is "999999"
    return pickupPincode !== '999999' && deliveryPincode !== '999999';
  }

  async checkBulkServiceability(pincodes: string[]): Promise<Map<string, boolean>> {
    const map = new Map<string, boolean>();
    for (const pin of pincodes) {
      map.set(pin, pin !== '999999');
    }
    return map;
  }

  async createOrder(orderData: CreateCourierOrderDTO): Promise<CourierOrderResponse> {
    const mockTrackingId = `MOCK-TRK-${Math.floor(100000 + Math.random() * 900000)}`;
    const mockRequest = {
      orderNumber:      orderData.orderNumber,
      delivery_address: orderData.consAddress,
      recipient_name:   orderData.consName,
      recipient_email:  orderData.consEmail,
      carrier:          'MockCourier'
    };
    const mockResponse = {
      success:         true,
      tracking_number: mockTrackingId,
      status:          'BOOKED'
    };
    return {
      trackingId:  mockTrackingId,
      status:      'CREATED',
      rawRequest:  mockRequest,
      rawResponse: mockResponse
    };
  }

  async trackOrder(trackingId: string): Promise<CourierTrackingResponse> {
    return {
      status:      'IN_TRANSIT',
      rawResponse: { tracking_number: trackingId, status: 'IN_TRANSIT' }
    };
  }

  async cancelOrder(trackingId: string): Promise<CourierCancelResponse> {
    return {
      success:     true,
      status:      'CANCELLED',
      rawResponse: { tracking_number: trackingId, success: true }
    };
  }
}

// Register the test adapter dynamically
CourierRouter.registerCourier('MockCourier', () => new MockCourierAdapter());

// Shared fixture payload matching schema
const baseOrderPayload = {
  orderNumber:       'ORD-TEST-001',
  courier_partner:   'MockCourier',
  // Consignee
  consName:          'Testy Tester',
  consMobile:        9876543210,
  consEmail:         'test@example.com',
  consAddress:       'Test Lane 1, Sector 5',
  consCity:          'Gurgaon',
  consState:         'Haryana',
  consPincode:       122001,
  consCountry:       'India',
  consAddressType:   'Home',
  // Shipper
  shprName:          'Acme Sellers Pvt Ltd',
  shprMobile:        9425018023,
  shprEmail:         'seller@acme.com',
  shprAddress:       'Plot 137, Industrial Area, Govindpura',
  shprCity:          'Bhopal',
  shprState:         'Madhya Pradesh',
  shprPincode:       462023,
  shprCountry:       'India',
  shprAddressType:   'Seller',
  // Package
  weight:            1.5,
  length:            20,
  breadth:           15,
  height:            10,
  pieces:            1,
  // Finance
  declaredValue:     500,
  collectableValue:  0,
  payMode:           'PPD' as const,
  // Invoice
  invoiceNumber:     'INV-TEST-001',
  invoiceDate:       '2024-10-02',
  itemDescription:   'Books',
  itemQuantity:      1,
};

async function runTests() {
  console.log('🧪 Starting Re-architected Multi-Courier Platform Verification Tests...');

  // 1. Resolve tests
  console.log('\n--- Test 1: CourierRouter resolves correct adapters ---');
  const mockAdapter = CourierRouter.getCourier('MockCourier');
  assert.ok(mockAdapter instanceof MockCourierAdapter, 'Should resolve MockCourierAdapter');
  console.log('✓ CourierRouter successfully resolved registered adapter');

  try {
    CourierRouter.getCourier('NonExistentCourier');
    assert.fail('Should have thrown for invalid courier name');
  } catch (error: any) {
    assert.strictEqual(error.statusCode, 400);
    console.log('✓ CourierRouter correctly threw error for unsupported courier');
  }

  // 2. Serviceability & Order persistence tests
  console.log('\n--- Test 2: OrderService and Repository Mock with tracking history and pincode check ---');
  const mockDbStore: Record<string, any> = {};
  const mockHistoryStore: any[] = [];
  const mockRepository = {
    getNextSequenceValue: async (seqName: string) => {
      mockDbStore[seqName] = (mockDbStore[seqName] || 0) + 1;
      return mockDbStore[seqName];
    },
    findByOrderNumber:  async (orderNumber: string) => Object.values(mockDbStore).find(o => o.orderNumber === orderNumber) || null,
    findByInternalOrderId: async (orderId: string) => mockDbStore[orderId] || null,
    findByTrackingId: async (trackingId: string) =>
      Object.values(mockDbStore).find(o => o.awbNumber === trackingId) || null,
    create: async (orderData: any) => {
      // Mock generating an orderId if not provided (though OrderService generates it now)
      const id = orderData.orderId || `MCP-TEST-${Math.floor(Math.random()*1000)}`;
      mockDbStore[id] = { ...orderData, orderId: id, createdAt: new Date(), updatedAt: new Date() };
      return mockDbStore[id];
    },
    update: async (orderId: string, updateData: any) => {
      if (!mockDbStore[orderId]) return null;
      mockDbStore[orderId] = { ...mockDbStore[orderId], ...updateData, updatedAt: new Date() };
      return mockDbStore[orderId];
    },
    addTrackingHistory: async (historyData: any) => {
      const entry = { ...historyData, createdAt: new Date(), updatedAt: new Date() };
      mockHistoryStore.push(entry);
      return entry;
    }
  } as unknown as OrderRepository;

  const orderService = new OrderService(mockRepository);

  // 2a. Serviceability check fail
  try {
    await orderService.createOrder({
      ...baseOrderPayload,
      orderNumber: 'ORD-MOCK-FAIL',
      consPincode: 999999 // unserviceable
    });
    assert.fail('Should fail due to unserviceability');
  } catch (err: any) {
    assert.strictEqual(err.statusCode, 400);
    console.log('✓ OrderService correctly rejected unserviceable pincode order');
  }

  // 2b. Success order creation
  const newOrderResult = await orderService.createOrder({ ...baseOrderPayload, orderNumber: 'ORD-MOCK-SUCCESS' });
  assert.strictEqual(newOrderResult.isDuplicate, false);
  assert.strictEqual(newOrderResult.order.status, 'CREATED');
  assert.ok(newOrderResult.order.orderId, 'Should have an orderId assigned');
  assert.ok(newOrderResult.order.awbNumber, 'Should have a awbNumber assigned');
  assert.strictEqual(mockHistoryStore.length, 1, 'Should record 1 tracking history event');
  assert.strictEqual(mockHistoryStore[0].status, 'CREATED');
  console.log('✓ OrderService successfully validated, persisted, and manifested order');

  // 2c. Bulk Order Processing - concurrent and serviceability cached
  const bulkResult = await orderService.createBulkOrders([
    { ...baseOrderPayload, orderNumber: 'ORD-BULK-1' },
    { ...baseOrderPayload, orderNumber: 'ORD-BULK-2', consPincode: 999999 } // will fail early
  ]);

  assert.strictEqual(bulkResult.total, 2);
  assert.strictEqual(bulkResult.success_count, 1);
  assert.strictEqual(bulkResult.failure_count, 1);
  assert.strictEqual(bulkResult.results[0].success, true);
  assert.strictEqual(bulkResult.results[1].success, false);
  console.log('✓ Bulk order processing handles concurrent execution and early pincode serviceability check failure');

  // 2d. Tracking Order success
  const trackResult = await orderService.trackOrder(newOrderResult.order.orderId);
  assert.strictEqual(trackResult.status, 'IN_TRANSIT');
  assert.strictEqual(mockHistoryStore.length, 3, 'Should record tracking history event');
  console.log('✓ Order tracking successfully updated status and history');

  console.log('\n🎉 ALL RE-ARCHITECTED VERIFICATION TESTS PASSED SUCCESSFULLY!');
}

runTests().catch(err => {
  console.error('❌ Test execution failed:', err);
  process.exit(1);
});
