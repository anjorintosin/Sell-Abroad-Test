import { Response } from 'express';
import orderService from './order.service';
import ResponseFormatter from '@shared/utils/response-formatter';
import { AuthRequest } from '@shared/middleware/auth.middleware';
import logger from '@shared/utils/logger';
import { AppError } from '@shared/errors/app-error';

class OrderController {
  async create(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const { amount, currency } = req.body;
      const order = await orderService.create({
        merchantId: req.merchant.id,
        amount,
        currency: currency || 'usd',
      });

      return ResponseFormatter.success(res, order, 'Order created successfully', 201);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Create order error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to create order', 400);
    }
  }

  async getAll(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const orders = await orderService.getByMerchantId(req.merchant.id);
      return ResponseFormatter.success(res, orders, 'Orders retrieved successfully');
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Get orders error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to retrieve orders', 400);
    }
  }

  async getById(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const orderId = req.params.id;
      const order = await orderService.getById(orderId, req.merchant.id);
      return ResponseFormatter.success(res, order, 'Order retrieved successfully');
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Get order by ID error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to retrieve order', 400);
    }
  }

}

export default new OrderController();
