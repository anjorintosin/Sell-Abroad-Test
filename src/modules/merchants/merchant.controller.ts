import { Response } from 'express';
import merchantService from './merchant.service';
import ResponseFormatter from '@shared/utils/response-formatter';
import { AuthRequest } from '@shared/middleware/auth.middleware';
import logger from '@shared/utils/logger';
import { AppError } from '@shared/errors/app-error';

class MerchantController {
  async signup(req: any, res: Response): Promise<Response> {
    try {
      const { email, password, name } = req.body;
      const result = await merchantService.signup({ email, password, name });
      return ResponseFormatter.success(res, result, 'Merchant registered successfully', 201);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Merchant signup error:', {
        requestId: req.requestId,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Signup failed', 400);
    }
  }

  async login(req: any, res: Response): Promise<Response> {
    try {
      const { email, password } = req.body;
      const result = await merchantService.login(email, password);
      return ResponseFormatter.success(res, result, 'Login successful');
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Merchant login error:', {
        requestId: req.requestId,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Login failed', 401);
    }
  }

  async getProfile(req: AuthRequest, res: Response): Promise<Response> {
    try {
      if (!req.merchant) {
        return ResponseFormatter.unauthorized(res);
      }

      const profile = await merchantService.getProfile(req.merchant.id);
      return ResponseFormatter.success(res, profile, 'Profile retrieved successfully');
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Get profile error:', {
        requestId: req.requestId,
        merchantId: req.merchant?.id,
        error: error.message,
        stack: error.stack,
      });
      return ResponseFormatter.error(res, error.message || 'Failed to get profile', 400);
    }
  }
}

export default new MerchantController();
