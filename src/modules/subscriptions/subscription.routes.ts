import { Router } from 'express';
import subscriptionController from './subscription.controller';
import { authenticate } from '@shared/middleware/auth.middleware';
import { validate, validateParams } from '@shared/middleware/validation.middleware';
import {
  createSubscriptionSchema,
  confirmSubscriptionSchema,
  subscriptionIdParamSchema,
} from './subscription.validation';
import asyncHandler from '@shared/utils/async-handler';

const router = Router();

/**
 * @swagger
 * /subscriptions:
 *   post:
 *     summary: Create SetupIntent (step 1 of 2)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     description: |
 *       Creates a SetupIntent only. Use clientSecret with Stripe.js (e.g. confirmCardSetup).
 *       **When to call confirm:** After the user completes the Stripe.js flow and it succeeds,
 *       call POST /subscriptions/confirm with { setupIntentId } to create the subscription.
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
 *         description: SetupIntent created. Use clientSecret with Stripe.js, then call /subscriptions/confirm.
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
 *                     setupIntentId:
 *                       type: string
 *                       example: seti_1234567890
 *                       description: Pass this to POST /subscriptions/confirm after Stripe.js succeeds.
 *                     clientSecret:
 *                       type: string
 *                       description: Use with stripe.confirmCardSetup(clientSecret) to collect card and create mandate.
 *                       example: seti_xxx_secret_xxx
 *                     requires3DS:
 *                       type: boolean
 *                       description: True if 3DS may be required. Stripe.js handles it.
 *                     nextStep:
 *                       type: string
 *                       description: When to call confirm API (after Stripe.js succeeds).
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
/**
 * @swagger
 * /subscriptions/confirm:
 *   post:
 *     summary: Confirm subscription (step 2 of 2)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     description: |
 *       **When to call:** After the user completes Stripe.js (e.g. confirmCardSetup(clientSecret))
 *       and it succeeds. The SetupIntent is then "succeeded" and the payment method has a mandate.
 *       Call this with the setupIntentId from step 1 to create the subscription.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [setupIntentId]
 *             properties:
 *               setupIntentId:
 *                 type: string
 *                 example: seti_1234567890
 *                 description: From POST /subscriptions response. Use after Stripe.js confirms.
 *     responses:
 *       201:
 *         description: Subscription created successfully
 *       400:
 *         description: setupIntentId required, or SetupIntent not confirmed / invalid
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: SetupIntent not succeeded, or merchant already has active subscription
 */
router.use(authenticate);
router.get('/', asyncHandler(subscriptionController.getByMerchantId.bind(subscriptionController)));
router.post(
  '/',
  validate(createSubscriptionSchema),
  asyncHandler(subscriptionController.create.bind(subscriptionController))
);
router.post(
  '/confirm',
  validate(confirmSubscriptionSchema),
  asyncHandler(subscriptionController.confirm.bind(subscriptionController))
);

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
router.get(
  '/:subscriptionId',
  validateParams(subscriptionIdParamSchema),
  asyncHandler(subscriptionController.getById.bind(subscriptionController))
);

export default router;
