import { Router } from 'express';
import subscriptionController from './subscription.controller';
import { authenticate } from '@shared/middleware/auth.middleware';
import asyncHandler from '@shared/utils/async-handler';

const router = Router();

/**
 * @swagger
 * /subscriptions:
 *   post:
 *     summary: Create a subscription for the authenticated merchant
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     description: Creates a subscription for the merchant authenticated via JWT token. Merchant ID is automatically extracted from the token.
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               planId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional subscription plan ID. If not provided, uses default plan from environment.
 *                 example: "550e8400-e29b-41d4-a716-446655440000"
 *     responses:
 *       201:
 *         description: Subscription created successfully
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
 *                     subscriptionId:
 *                       type: string
 *                       example: sub_1234567890
 *                     status:
 *                       type: string
 *                       enum: [incomplete, active, trialing]
 *                     clientSecret:
 *                       type: string
 *                       nullable: true
 *                       description: Required for 3DS authentication if payment method requires action. Use with Stripe.js for custom payment UI.
 *                       example: pi_1234567890_secret_xxx
 *                     checkoutUrl:
 *                       type: string
 *                       nullable: true
 *                       description: Stripe Checkout payment link. Redirect user to this URL to complete payment. Handles 3DS automatically.
 *                       example: https://invoice.stripe.com/i/acct_xxx/xxx
 *                     requires3DS:
 *                       type: boolean
 *                       description: Indicates if 3DS (3D Secure) authentication is required. If true, clientSecret will be provided.
 *                       example: true
 *                     requiresPayment:
 *                       type: boolean
 *                       description: Indicates if payment is required to activate the subscription. If true, use checkoutUrl to complete payment.
 *                       example: true
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Conflict - Merchant already has an active subscription
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "You already have an active subscription. Please cancel your current subscription before creating a new one."
 *                 context:
 *                   type: object
 *                   properties:
 *                     merchantId:
 *                       type: string
 *                       format: uuid
 *                     existingSubscriptionId:
 *                       type: string
 *                       format: uuid
 *                     status:
 *                       type: string
 *                       enum: [active, past_due, unpaid, trialing, incomplete]
 *                     action:
 *                       type: string
 *       400:
 *         description: Bad request - Merchant not found or invalid request
 */
/**
 * @swagger
 * /subscriptions:
 *   get:
 *     summary: Get subscription for the authenticated merchant
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     description: Retrieves the subscription for the merchant authenticated via JWT token. Merchant ID is automatically extracted from the token.
 *     responses:
 *       200:
 *         description: Subscription retrieved successfully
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
 *                     stripe_subscription_id:
 *                       type: string
 *                     stripe_customer_id:
 *                       type: string
 *                     status:
 *                       type: string
 *                       enum: [active, past_due, canceled, unpaid, trialing, incomplete]
 *                     current_period_start:
 *                       type: string
 *                       format: date-time
 *                     current_period_end:
 *                       type: string
 *                       format: date-time
 *                     cancel_at_period_end:
 *                       type: boolean
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Subscription not found
 */
router.use(authenticate);
router.get('/', asyncHandler(subscriptionController.getByMerchantId.bind(subscriptionController)));
router.post('/', asyncHandler(subscriptionController.create.bind(subscriptionController)));

/**
 * @swagger
 * /subscriptions/{subscriptionId}:
 *   get:
 *     summary: Get a specific subscription by ID
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     description: Retrieves a specific subscription by ID for the authenticated merchant. Merchant ID is automatically extracted from the token to ensure authorization.
 *     parameters:
 *       - in: path
 *         name: subscriptionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Subscription ID
 *     responses:
 *       200:
 *         description: Subscription retrieved successfully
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
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Cannot access subscription for another merchant
 *       404:
 *         description: Subscription not found
 */
router.get('/:subscriptionId', asyncHandler(subscriptionController.getById.bind(subscriptionController)));

export default router;
