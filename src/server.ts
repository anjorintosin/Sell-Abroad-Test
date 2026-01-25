import app from './app';
import env from '@config/env';
import { connectDatabase } from '@config/database';
import logger from '@shared/utils/logger';
import webhookWorker from './jobs/workers/webhook.worker';
import emailService from '@modules/notifications/email.service';

const PORT = env.port;

async function startServer() {
  try {
    await connectDatabase();

    webhookWorker.start();

    const server = app.listen(PORT, () => {
      logger.info(`Server is running on port ${PORT}`);
      logger.info(`Environment: ${env.node_env}`);
      logger.info(`API Base URL: http://localhost:${PORT}/api`);
      logger.info(`Swagger Documentation: http://localhost:${PORT}/api-docs`);
    });

    const gracefulShutdown = (signal: string) => {
      logger.info(`${signal} received. Starting graceful shutdown...`);

      server.close(async () => {
        logger.info('HTTP server closed');

        try {
          await webhookWorker.stop();
          process.exit(0);
        } catch (error) {
          logger.error('Error during shutdown:', error);
          process.exit(1);
        }
      });

      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
