import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import env from '@config/env';
import ResponseFormatter from '@shared/utils/response-formatter';

export interface AuthRequest extends Request {
  merchant?: {
    id: string;
    email: string;
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      ResponseFormatter.unauthorized(res, 'Unauthorized');
      return;
    }

    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(token, env.jwt.secret) as {
        id: string;
        email: string;
      };

      req.merchant = decoded;
      next();
    } catch (error: any) {
      if (error.name === 'TokenExpiredError') {
        ResponseFormatter.unauthorized(res, 'Token expired');
      } else {
        ResponseFormatter.unauthorized(res, 'Invalid token');
      }
      return;
    }
  } catch (error) {
    ResponseFormatter.error(res, 'Authentication error', 401);
  }
};

export default authenticate;
