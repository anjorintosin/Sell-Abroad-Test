import { Response } from 'express';

export interface ApiResponse<T = any> {
  status: boolean;
  message: string;
  data?: T;
  error?: string;
  errors?: any[];
  context?: Record<string, any>;
}

export class ResponseFormatter {
  static success<T>(
    res: Response,
    data: T,
    message: string = 'Success',
    statusCode: number = 200
  ): Response {
    const response: ApiResponse<T> = {
      status: true,
      message,
      data,
    };
    return res.status(statusCode).json(response);
  }

  static error(
    res: Response,
    message: string = 'An error occurred',
    statusCode: number = 500,
    error?: string,
    context?: Record<string, any>
  ): Response {
    const response: ApiResponse = {
      status: false,
      message,
      ...(error && { error }),
      ...(context && { context }),
    };
    return res.status(statusCode).json(response);
  }

  static badRequest(res: Response, message: string = 'Bad request'): Response {
    return this.error(res, message, 400);
  }

  static unauthorized(res: Response, message: string = 'Unauthorized'): Response {
    return this.error(res, message, 401);
  }

  static notFound(res: Response, message: string = 'Resource not found'): Response {
    return this.error(res, message, 404);
  }

  static forbidden(res: Response, message: string = 'Forbidden'): Response {
    return this.error(res, message, 403);
  }
}

export default ResponseFormatter;
