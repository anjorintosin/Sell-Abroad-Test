import Joi from 'joi';
import { VALIDATION } from '@shared/constants';

export const createOrderSchema = Joi.object({
  amount: Joi.number().positive().precision(2).required().messages({
    'number.positive': VALIDATION.ORDER.AMOUNT_POSITIVE,
    'number.precision': VALIDATION.ORDER.AMOUNT_PRECISION,
    'any.required': VALIDATION.ORDER.AMOUNT_REQUIRED,
  }),
  currency: Joi.string().length(3).uppercase().optional().default('USD').messages({
    'string.length': VALIDATION.ORDER.CURRENCY_LENGTH,
  }),
});

export const orderIdParamSchema = Joi.object({
  id: Joi.string().uuid().required(),
});
