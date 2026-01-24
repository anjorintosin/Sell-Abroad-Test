import { Worker, Job } from 'bullmq';
import { bullmqConnection } from '@config/redis';
import webhookService from '@modules/webhooks/webhook.service';
import stripeEventRepository from '@modules/webhooks/stripe-event.repository';
import stripe from '@config/stripe';
import logger from '@shared/utils/logger';
import { QUEUE, LOG } from '@shared/constants';

interface WebhookJobData {
  eventId: string;
  stripeEventId: string;
  eventType: string;
  eventData: any;
}

class WebhookWorker {
  private worker: Worker<WebhookJobData> | null = null;

  start() {
    this.worker = new Worker<WebhookJobData>(
      QUEUE.WEBHOOK_PROCESSING,
      async (job: Job<WebhookJobData>) => {
        const { eventId, stripeEventId, eventType, eventData } = job.data;

        logger.info(LOG.WORKER.JOB_STARTED, {
          jobId: job.id,
          eventId,
          stripeEventId,
          eventType,
        });

        try {
          const event = await stripe.events.retrieve(stripeEventId);

          await webhookService.processEvent(event);

          await stripeEventRepository.markAsProcessed(eventId);

          logger.info(LOG.WORKER.JOB_COMPLETED, {
            jobId: job.id,
            eventId,
            stripeEventId,
            eventType,
          });

          return { success: true, eventId, eventType };
        } catch (error: any) {
          logger.error(LOG.WORKER.JOB_FAILED, {
            jobId: job.id,
            eventId,
            stripeEventId,
            eventType,
            error: error.message,
            stack: error.stack,
          });
          throw error;
        }
      },
      {
        connection: bullmqConnection,
        concurrency: 5,
        limiter: {
          max: 50,
          duration: 60000,
        },
      }
    );

    this.worker.on('completed', (job) => {
      logger.info(LOG.WORKER.JOB_COMPLETED, {
        jobId: job.id,
        eventType: job.data.eventType,
      });
    });

    this.worker.on('failed', (job, err) => {
      logger.error(LOG.WORKER.JOB_FAILED, {
        jobId: job?.id,
        eventId: job?.data.eventId,
        error: err.message,
      });
    });

    logger.info(LOG.WORKER.WEBHOOK_WORKER_STARTED);
  }

  stop() {
    if (this.worker) {
      this.worker.close();
      this.worker = null;
      logger.info(LOG.WORKER.WEBHOOK_WORKER_STOPPED);
    }
  }
}

export default new WebhookWorker();
