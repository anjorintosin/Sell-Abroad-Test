import Joi from 'joi';

export const createSubscriptionSchema = Joi.object({
  planId: Joi.string().uuid().optional().allow(null, '').empty(['', null]),
});

export const confirmSubscriptionSchema = Joi.object({
  setupIntentId: Joi.string().required().pattern(/^seti_[a-zA-Z0-9]+$/).messages({
    'string.pattern.base': 'setupIntentId must be a valid Stripe SetupIntent ID (e.g. seti_xxx)',
    'any.required': 'setupIntentId is required',
  }),
}).options({ stripUnknown: true });

export const subscriptionIdParamSchema = Joi.object({
  subscriptionId: Joi.string().uuid().required(),
});
