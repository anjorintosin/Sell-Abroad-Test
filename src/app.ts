import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';
import env from '@config/env';
import logger from '@shared/utils/logger';
import { errorHandler, notFoundHandler } from '@shared/middleware/error-handler.middleware';
import { requestIdMiddleware } from '@shared/middleware/request-id.middleware';
import { swaggerSpec } from '@config/swagger';

import merchantRoutes from '@modules/merchants/merchant.routes';
import subscriptionRoutes from '@modules/subscriptions/subscription.routes';
import orderRoutes from '@modules/orders/order.routes';
import webhookRoutes from '@modules/webhooks/webhook.routes';

const app: Application = express();

app.set('trust proxy', true);

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(requestIdMiddleware);

app.get('/health', (req, res) => {
  res.json({
    status: 'success',
    message: 'SellAbroad API is running',
    timestamp: new Date().toISOString(),
    environment: env.node_env,
  });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'SellAbroad API Documentation',
}));

app.get('/api-docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

app.use('/api/webhooks/stripe', webhookRoutes);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/merchants', merchantRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/orders', orderRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
