import { Request, Response } from 'express';
import webhookService from './webhook.service';
import { webhookQueue } from '@config/bullmq';
import logger from '@shared/utils/logger';
import ResponseFormatter from '@shared/utils/response-formatter';
import { AppError } from '@shared/errors/app-error';
import env from '@config/env';
import { JOB_NAME, LOG } from '@shared/constants';

const MSG_MISSING_STRIPE_SIGNATURE = 'Missing stripe-signature header';
const MSG_WEBHOOK_RECEIVED = 'Webhook received';
const MSG_WEBHOOK_PROCESSING_FAILED = 'Webhook processing failed';

class WebhookController {
  async handle(req: Request, res: Response): Promise<Response> {
    const signature = req.headers['stripe-signature'] as string;

    if (!signature && env.node_env !== 'development') {
      return ResponseFormatter.error(res, MSG_MISSING_STRIPE_SIGNATURE, 400);
    }

    try {
      const event = await webhookService.verifySignature(req.body, signature || '');
      const persistedEvent = await webhookService.persistEvent(event);

      await webhookQueue.add(JOB_NAME.PROCESS_WEBHOOK, {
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

      logger.info(LOG.WEBHOOK.EVENT_ENQUEUED, {
        requestId: req.requestId,
        eventId: event.id,
        eventType: event.type,
      });

      return ResponseFormatter.success(res, { received: true }, MSG_WEBHOOK_RECEIVED, 200);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error(LOG.WEBHOOK.HANDLER_ERROR, {
        requestId: req.requestId,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || MSG_WEBHOOK_PROCESSING_FAILED, 400);
    }
  }
}

export default new WebhookController();
