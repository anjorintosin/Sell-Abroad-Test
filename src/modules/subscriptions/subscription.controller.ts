import { Response } from 'express';
import subscriptionService from './subscription.service';
import ResponseFormatter from '@shared/utils/response-formatter';
import { AuthRequest } from '@shared/middleware/auth.middleware';
import logger from '@shared/utils/logger';
import { AuthorizationError, AppError } from '@shared/errors/app-error';

class SubscriptionController {
  async create(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const planId = req.body?.planId ?? undefined;
      const result = await subscriptionService.create(req.merchant.id, planId);
      return ResponseFormatter.success(res, result, 'SetupIntent created. See data.nextStep for when to call confirm.', 201);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Create subscription error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to create subscription', 400);
    }
  }

  async confirm(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const setupIntentId = req.body.setupIntentId as string;
      const result = await subscriptionService.confirm(req.merchant.id, setupIntentId);
      return ResponseFormatter.success(res, result, 'Subscription created successfully', 201);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Confirm subscription error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to confirm subscription', 400);
    }
  }

  async getByMerchantId(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const subscription = await subscriptionService.getByMerchantId(req.merchant.id);
      return ResponseFormatter.success(res, subscription, 'Subscription retrieved successfully');
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Get subscription error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to retrieve subscription', 400);
    }
  }

  async getById(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const subscriptionId = req.params.subscriptionId;
      const subscription = await subscriptionService.getById(subscriptionId, req.merchant.id);
      return ResponseFormatter.success(res, subscription, 'Subscription retrieved successfully');
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Get subscription by ID error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to retrieve subscription', 400);
    }
  }
}

export default new SubscriptionController();
