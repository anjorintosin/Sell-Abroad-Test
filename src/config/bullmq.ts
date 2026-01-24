import { Queue, Worker } from 'bullmq';
import { bullmqConnection } from './redis';
import logger from '@shared/utils/logger';
import { QUEUE, LOG } from '@shared/constants';

export const webhookQueue = new Queue(QUEUE.WEBHOOK_PROCESSING, {
  connection: bullmqConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
});

webhookQueue.on('error', (error) => {
  logger.error(LOG.QUEUE.ERROR, { error: error.message });
});

export default webhookQueue;
