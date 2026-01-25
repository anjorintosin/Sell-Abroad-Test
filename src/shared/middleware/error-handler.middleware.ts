import { Request, Response, NextFunction } from 'express';
import logger from '@shared/utils/logger';
import ResponseFormatter from '@shared/utils/response-formatter';
import env from '@config/env';
import { AppError } from '@shared/errors/app-error';

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (res.headersSent) {
    return;
  }

  const requestId = req.requestId || 'unknown';

  if (err instanceof AppError) {
    logger.error('Application Error:', {
      requestId,
      message: err.message,
      statusCode: err.statusCode,
      code: err.code,
      context: err.context,
      url: req.originalUrl,
      method: req.method,
      stack: env.node_env === 'development' ? err.stack : undefined,
    });

    ResponseFormatter.error(
      res,
      err.message,
      err.statusCode,
      undefined,
      err.context
    );
    return;
  }

  logger.error('Unhandled Error:', {
    requestId,
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    errorName: err.name,
  });

  const message = env.node_env === 'development'
    ? err.message
    : 'An unexpected error occurred';

  ResponseFormatter.error(
    res,
    message,
    500,
    undefined
  );
};

export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  ResponseFormatter.notFound(
    res,
    `Route ${req.originalUrl} not found`
  );
};

export default errorHandler;
