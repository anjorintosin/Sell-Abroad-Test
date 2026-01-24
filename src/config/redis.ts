import Redis from 'ioredis';
import env from './env';
import logger from '@shared/utils/logger';

const redis = new Redis({
  host: env.redis.host,
  port: env.redis.port,
  password: env.redis.password,
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on('connect', () => {
  logger.info('Redis connected');
});

redis.on('error', (error) => {
  logger.debug('Redis connection error (will retry):', error.message);
});

export const bullmqConnection = {
  host: env.redis.host,
  port: env.redis.port,
  password: env.redis.password,
};

export default redis;
