import { Router } from 'express';
import orderController from './order.controller';
import { authenticate } from '@shared/middleware/auth.middleware';
import { validate, validateParams } from '@shared/middleware/validation.middleware';
import { createOrderSchema, orderIdParamSchema } from './order.validation';
import asyncHandler from '@shared/utils/async-handler';

const router = Router();

/**
 * @swagger
 * /orders:
 *   post:
 *     summary: Create a new order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - amount
 *             properties:
 *               amount:
 *                 type: number
 *                 minimum: 0.01
 *                 example: 1000
 *                 description: Order amount in cents
 *               currency:
 *                 type: string
 *                 length: 3
 *                 default: USD
 *                 example: USD
 *     responses:
 *       201:
 *         description: Order created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     merchantId:
 *                       type: string
 *                     amount:
 *                       type: number
 *                     currency:
 *                       type: string
 *                     status:
 *                       type: string
 *                       enum: [pending, paid, payment_failed]
 *                     stripeInvoiceId:
 *                       type: string
 *                       description: Stripe invoice ID created automatically for this order
 *                       example: in_1234567890
 *                     checkoutUrl:
 *                       type: string
 *                       nullable: true
 *                       description: Stripe invoice hosted payment URL. Redirect user to this URL to complete payment. Only available for pending orders.
 *                       example: https://invoice.stripe.com/i/acct_xxx/xxx
 *       401:
 *         description: Unauthorized
 *       400:
 *         description: Validation error
 */
/**
 * @swagger
 * /orders:
 *   get:
 *     summary: Get all orders for the authenticated merchant
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Orders retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       merchant_id:
 *                         type: string
 *                         format: uuid
 *                       amount:
 *                         type: number
 *                       currency:
 *                         type: string
 *                       status:
 *                         type: string
 *                         enum: [pending, paid, payment_failed]
 *                       stripe_invoice_id:
 *                         type: string
 *                         nullable: true
 *                       checkoutUrl:
 *                         type: string
 *                         nullable: true
 *                         description: Stripe Checkout payment link. Only available for pending orders.
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *                       updated_at:
 *                         type: string
 *                         format: date-time
 *       401:
 *         description: Unauthorized
 */
router.use(authenticate);
router.get('/', asyncHandler(orderController.getAll.bind(orderController)));
router.post('/', validate(createOrderSchema), asyncHandler(orderController.create.bind(orderController)));

/**
 * @swagger
 * /orders/{id}:
 *   get:
 *     summary: Get a specific order by ID
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
 *     responses:
 *       200:
 *         description: Order retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     merchant_id:
 *                       type: string
 *                       format: uuid
 *                     amount:
 *                       type: number
 *                     currency:
 *                       type: string
 *                     status:
 *                       type: string
 *                       enum: [pending, paid, payment_failed]
 *                     stripe_invoice_id:
 *                       type: string
 *                       nullable: true
 *                     checkoutUrl:
 *                       type: string
 *                       nullable: true
 *                       description: Stripe invoice hosted payment URL. Only available for pending orders.
 *                     created_at:
 *                       type: string
 *                       format: date-time
 *                     updated_at:
 *                       type: string
 *                       format: date-time
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Cannot access order for another merchant
 *       404:
 *         description: Order not found
 */
router.get(
  '/:id',
  validateParams(orderIdParamSchema),
  asyncHandler(orderController.getById.bind(orderController))
);

export default router;
