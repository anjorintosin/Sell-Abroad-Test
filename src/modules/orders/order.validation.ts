import Joi from 'joi';

export const createOrderSchema = Joi.object({
  amount: Joi.number().positive().precision(2).required().messages({
    'number.positive': 'Amount must be a positive number',
    'number.precision': 'Amount must have at most 2 decimal places',
    'any.required': 'Amount is required',
  }),
  currency: Joi.string().length(3).uppercase().optional().default('USD').messages({
    'string.length': 'Currency must be a 3-letter ISO code',
  }),
});
