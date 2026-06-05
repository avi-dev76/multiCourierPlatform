import { Router } from 'express';
import { OrderController } from '../controllers/orderController.js';
import { OrderService } from '../services/orderService.js';
import { OrderRepository } from '../repositories/orderRepository.js';

const router = Router();

// Inject repositories, services, and controllers
const orderRepository = new OrderRepository();
const orderService = new OrderService(orderRepository);
const orderController = new OrderController(orderService);

/**
 * @openapi
 * /api/v1/orders:
 *   post:
 *     summary: Create a shipment order (Single)
 *     description: Validates pincodes and manifests a shipment with the resolved courier partner.
 *     tags: [Orders]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/OrderInput'
 *     responses:
 *       201:
 *         description: Order created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/CreateOrderResponse'
 *                 is_duplicate:
 *                   type: boolean
 *                   example: false
 *       200:
 *         description: Idempotent duplicate request
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/CreateOrderResponse'
 *                 is_duplicate:
 *                   type: boolean
 *                   example: true
 *       400:
 *         description: Validation or serviceability error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/NormalizedError'
 *       500:
 *         description: Server error
 */
router.post('/', orderController.createOrder);

/**
 * @openapi
 * /api/v1/orders/bulk:
 *   post:
 *     summary: Create shipment orders in bulk (up to 100)
 *     description: Concurrently process orders using Promise.allSettled and pre-fetches serviceable pincodes.
 *     tags: [Orders]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - orders
 *             properties:
 *               orders:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/OrderInput'
 *     responses:
 *       207:
 *         description: Bulk process outcome (partial success handled)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/BulkOrderResult'
 *       400:
 *         description: Validation limits exceeded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/NormalizedError'
 */
router.post('/bulk', orderController.createBulkOrders);

/**
 * @openapi
 * /api/v1/orders/{orderNumber}/track:
 * /api/v1/orders/{orderId}/track:
 *   get:
 *     summary: Get shipment tracking details
 *     description: Returns tracking milestones and normalized status.
 *     tags: [Orders]
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *         description: The internal platform order ID (e.g. MCP-...)
 *     responses:
 *       200:
 *         description: Tracking details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     orderId:
 *                       type: string
 *                     status:
 *                       type: string
 *                     awbNumber:
 *                       type: string
 *                     courier_status_details:
 *                       type: object
 *       404:
 *         description: Order not found
 */
router.get('/:orderId/track', orderController.trackOrder);

/**
 * @openapi
 * /api/v1/orders/{orderId}/cancel:
 *   post:
 *     summary: Cancel a shipment order
 *     description: Requests cancellation with the courier partner before pickup.
 *     tags: [Orders]
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *         example: "ORD-2024-1002"
 *     responses:
 *       200:
 *         description: Shipment cancelled
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Order 'ORD-2024-1002' was successfully cancelled."
 *                 successResponse:
 *                   type: array
 *                   items:
 *                     type: object
 *                 failureResponse:
 *                   type: array
 *                   items:
 *                     type: object
 *       400:
 *         description: Rejection by courier or cancellation error
 */
router.post('/:orderId/cancel', orderController.cancelOrder);

export const orderRoutes = router;
