import { Request, Response } from 'express';
import webhookService from './webhook.service';
import { webhookQueue } from '@config/bullmq';
import logger from '@shared/utils/logger';
import ResponseFormatter from '@shared/utils/response-formatter';
import { AppError } from '@shared/errors/app-error';
import env from '@config/env';

class WebhookController {
  async handle(req: Request, res: Response): Promise<Response> {
    const signature = req.headers['stripe-signature'] as string;

    if (!signature && env.node_env !== 'development') {
      return ResponseFormatter.error(res, 'Missing stripe-signature header', 400);
    }

    try {
      const event = await webhookService.verifySignature(req.body, signature || '');
      const persistedEvent = await webhookService.persistEvent(event);

      await webhookQueue.add('process-webhook', {
        eventId: persistedEvent.id,
        stripeEventId: event.id,
        eventType: event.type,
        eventData: event.data.object,
      }, {
        jobId: `webhook-${event.id}`,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      });

      logger.info('[WEBHOOK] event=enqueued', {
        requestId: req.requestId,
        eventId: event.id,
        eventType: event.type,
      });

      return ResponseFormatter.success(res, { received: true }, 'Webhook received', 200);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('[WEBHOOK] handler=error', {
        requestId: req.requestId,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Webhook processing failed', 400);
    }
  }
}

export default new WebhookController();
