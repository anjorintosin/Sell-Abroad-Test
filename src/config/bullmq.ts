import { Queue, Worker } from 'bullmq';
import { bullmqConnection } from './redis';
import logger from '@shared/utils/logger';

export const webhookQueue = new Queue('webhook-processing', {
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
  logger.error('[QUEUE] error', { error: error.message });
});

export default webhookQueue;
