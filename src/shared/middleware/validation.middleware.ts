import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import ResponseFormatter from '@shared/utils/response-formatter';
import { ValidationError } from '@shared/errors/app-error';
import logger from '@shared/utils/logger';

export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      logger.warn('Validation error:', {
        requestId: req.requestId,
        url: req.originalUrl,
        method: req.method,
        errors,
      });

      ResponseFormatter.badRequest(
        res,
        `Validation error: ${errors.map(e => e.message).join(', ')}`
      );
      return;
    }

    req.body = value;
    next();
  };
};

export const validateParams = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.params, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      logger.warn('Validation error (params):', {
        requestId: req.requestId,
        url: req.originalUrl,
        method: req.method,
        errors,
      });

      ResponseFormatter.badRequest(
        res,
        `Validation error: ${errors.map((e) => e.message).join(', ')}`
      );
      return;
    }

    req.params = value;
    next();
  };
};

export default validate;
