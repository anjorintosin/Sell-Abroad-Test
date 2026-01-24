import { Router } from 'express';
import webhookController from './webhook.controller';
import express from 'express';
import asyncHandler from '@shared/utils/async-handler';

const router = Router();

/**
 * @swagger
 * /webhooks/stripe:
 *   post:
 *     summary: Stripe webhook endpoint
 *     tags: [Webhooks]
 *     description: Receives and processes Stripe webhook events. This endpoint expects raw JSON body for signature verification.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Stripe webhook event payload
 *     responses:
 *       200:
 *         description: Webhook received and enqueued for processing
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Webhook received
 *                 data:
 *                   type: object
 *                   properties:
 *                     received:
 *                       type: boolean
 *                       example: true
 *       400:
 *         description: Invalid webhook signature or processing error
 */
router.post(
  '/',
  express.raw({ type: 'application/json' }),
  asyncHandler(webhookController.handle.bind(webhookController))
);

export default router;
