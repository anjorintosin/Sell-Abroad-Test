import subscriptionRepository from './subscription.repository';
import subscriptionPlanRepository from './subscription-plan.repository';
import merchantRepository from '@modules/merchants/merchant.repository';
import stripe from '@config/stripe';
import env from '@config/env';
import logger from '@shared/utils/logger';
import { NotFoundError, ConflictError, AuthorizationError } from '@shared/errors/app-error';
import {
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_CONFLICT_MESSAGES,
  SUBSCRIPTION_CONFLICT_ACTION,
  SUBSCRIPTION_MESSAGES,
  LOG,
  STRIPE,
  INVOICE_STATUS,
} from '@shared/constants';

class SubscriptionService {

  async create(merchantId: string, planId?: string) {
    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new NotFoundError('Merchant', { merchantId });
    }

    const existingSubscription = await subscriptionRepository.findByMerchantId(merchantId);
    if (existingSubscription && existingSubscription.status !== SUBSCRIPTION_STATUS.CANCELED) {
      const message =
        SUBSCRIPTION_CONFLICT_MESSAGES[existingSubscription.status] ??
        SUBSCRIPTION_MESSAGES.CONFLICT_DEFAULT(existingSubscription.status);

      throw new ConflictError(message, {
        merchantId,
        existingSubscriptionId: existingSubscription.id,
        status: existingSubscription.status,
        action: SUBSCRIPTION_CONFLICT_ACTION,
      });
    }

    let priceId = env.stripe.priceId;
    if (planId) {
      const plan = await subscriptionPlanRepository.findById(planId);
      if (!plan) {
        throw new NotFoundError('Subscription plan', { planId });
      }
      if (!plan.is_active) {
        throw new ConflictError(SUBSCRIPTION_MESSAGES.PLAN_NOT_ACTIVE, { planId });
      }
      priceId = plan.stripe_price_id;
    }

    let stripeCustomerId = merchant.stripe_customer_id;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: merchant.email,
        name: merchant.name,
        metadata: {
          merchant_id: merchantId,
        },
      });

      await merchantRepository.update(merchantId, {
        stripe_customer_id: customer.id,
      });

      stripeCustomerId = customer.id;

      logger.info(LOG.MERCHANT.ACTION_STRIPE_CUSTOMER_CREATED, {
        merchantId,
        stripeCustomerId: customer.id,
      });
    }

    const setupIntent = await stripe.setupIntents.create({
      customer: stripeCustomerId,
      payment_method_types: ['card'],
      usage: 'off_session',
      metadata: {
        merchant_id: merchantId,
        plan_id: planId ?? '',
        price_id: priceId,
      },
    });

    logger.info(LOG.SUBSCRIPTION.ACTION_CREATED, {
      merchantId,
      setupIntentId: setupIntent.id,
    });

    const clientSecret = setupIntent.client_secret;
    if (!clientSecret) {
      logger.error('[SUBSCRIPTION] setup_intent_missing_client_secret', {
        merchantId,
        setupIntentId: setupIntent.id,
      });
      throw new Error('SetupIntent missing client_secret. Please retry.');
    }

    return {
      setupIntentId: setupIntent.id,
      clientSecret,
      requires3DS: setupIntent.status === 'requires_action',
      nextStep:
        'When to call confirm: after the user completes Stripe.js (e.g. confirmCardSetup(clientSecret)) and it succeeds. ' +
        'Then POST /subscriptions/confirm with body { setupIntentId } to create the subscription.',
    };
  }

  async confirm(merchantId: string, setupIntentId: string) {
    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new NotFoundError('Merchant', { merchantId });
    }

    const existingSubscription = await subscriptionRepository.findByMerchantId(merchantId);
    if (existingSubscription && existingSubscription.status !== SUBSCRIPTION_STATUS.CANCELED) {
      const message =
        SUBSCRIPTION_CONFLICT_MESSAGES[existingSubscription.status] ??
        SUBSCRIPTION_MESSAGES.CONFLICT_DEFAULT(existingSubscription.status);
      throw new ConflictError(message, {
        merchantId,
        existingSubscriptionId: existingSubscription.id,
        status: existingSubscription.status,
        action: SUBSCRIPTION_CONFLICT_ACTION,
      });
    }

    const stripeCustomerId = merchant.stripe_customer_id;
    if (!stripeCustomerId) {
      throw new ConflictError('No Stripe customer. Call create first.', { merchantId });
    }

    const setupIntent = await stripe.setupIntents.retrieve(setupIntentId);
    if (setupIntent.metadata?.merchant_id !== merchantId || setupIntent.customer !== stripeCustomerId) {
      throw new AuthorizationError('SetupIntent does not belong to this merchant', {
        setupIntentId,
        merchantId,
      });
    }
    if (setupIntent.status !== 'succeeded') {
      throw new ConflictError(
        `SetupIntent not confirmed. Status: ${setupIntent.status}. Client must confirm with Stripe.js first.`,
        { setupIntentId, status: setupIntent.status }
      );
    }

    const paymentMethodId = setupIntent.payment_method as string;
    if (!paymentMethodId) {
      throw new ConflictError('SetupIntent has no payment method', { setupIntentId });
    }

    const priceId = setupIntent.metadata?.price_id ?? env.stripe.priceId;

    let subscription;
    try {
      subscription = await stripe.subscriptions.create({
        customer: stripeCustomerId,
        items: [{ price: priceId }],
        default_payment_method: paymentMethodId,
        payment_behavior: 'error_if_incomplete',
        expand: ['latest_invoice.payment_intent'],
      });
    } catch (error: any) {
      if (error.code === STRIPE.RESOURCE_MISSING && error.param === STRIPE.PARAM_PRICE) {
        logger.error(LOG.SUBSCRIPTION.INVALID_PRICE_ID, {
          merchantId,
          priceId,
          error: error.message,
        });
        throw new NotFoundError(SUBSCRIPTION_MESSAGES.PRICE_NOT_FOUND(priceId), {
          priceId,
          hint: SUBSCRIPTION_MESSAGES.PRICE_HINT,
        });
      }
      throw error;
    }

    const invoice = subscription.latest_invoice as any;
    const paymentIntent = invoice?.payment_intent;
    let clientSecret: string | null = null;
    let checkoutUrl: string | null = null;

    if (paymentIntent && paymentIntent.status === 'requires_action') {
      clientSecret = paymentIntent.client_secret;
    }

    if (subscription.status === SUBSCRIPTION_STATUS.INCOMPLETE && invoice?.id) {
      try {
        let finalInvoice = invoice;
        if (invoice.status === INVOICE_STATUS.DRAFT) {
          finalInvoice = await stripe.invoices.finalizeInvoice(invoice.id);
        } else if (typeof invoice === 'string') {
          finalInvoice = await stripe.invoices.retrieve(invoice);
        } else {
          finalInvoice = await stripe.invoices.retrieve(invoice.id);
        }
        if (finalInvoice.hosted_invoice_url) {
          checkoutUrl = finalInvoice.hosted_invoice_url;
          logger.info(LOG.SUBSCRIPTION.USING_HOSTED_INVOICE_URL, {
            merchantId,
            subscriptionId: subscription.id,
            invoiceId: finalInvoice.id,
          });
        } else {
          logger.warn(LOG.SUBSCRIPTION.NO_HOSTED_INVOICE_URL_AVAILABLE, {
            merchantId,
            subscriptionId: subscription.id,
            invoiceId: finalInvoice.id,
            invoiceStatus: finalInvoice.status,
            message: SUBSCRIPTION_MESSAGES.NO_HOSTED_URL,
          });
        }
      } catch (error: any) {
        logger.error(LOG.SUBSCRIPTION.FAILED_TO_GET_PAYMENT_URL, {
          merchantId,
          subscriptionId: subscription.id,
          error: error.message,
        });
      }
    }

    await subscriptionRepository.create({
      merchant_id: merchantId,
      stripe_subscription_id: subscription.id,
      stripe_customer_id: stripeCustomerId,
      status: subscription.status as any,
      current_period_start: new Date(subscription.current_period_start * 1000),
      current_period_end: new Date(subscription.current_period_end * 1000),
      cancel_at_period_end: subscription.cancel_at_period_end || false,
    });

    logger.info(LOG.SUBSCRIPTION.ACTION_CREATED, {
      merchantId,
      subscriptionId: subscription.id,
      status: subscription.status,
    });

    const requires3DS = !!clientSecret;
    const requiresPayment = subscription.status === SUBSCRIPTION_STATUS.INCOMPLETE;

    return {
      subscriptionId: subscription.id,
      status: subscription.status,
      clientSecret,
      checkoutUrl,
      requires3DS,
      requiresPayment,
    };
  }

  async getByMerchantId(merchantId: string) {
    const subscription = await subscriptionRepository.findByMerchantId(merchantId);
    if (!subscription) {
      throw new NotFoundError('Subscription', { merchantId });
    }
    return subscription;
  }

  async getById(subscriptionId: string, merchantId: string) {
    const subscription = await subscriptionRepository.findById(subscriptionId);
    if (!subscription) {
      throw new NotFoundError('Subscription', { subscriptionId });
    }
    if (subscription.merchant_id !== merchantId) {
      throw new AuthorizationError('Cannot access subscription for another merchant', {
        subscriptionId,
        merchantId,
      });
    }
    return subscription;
  }

  async updateFromStripeEvent(
    stripeSubscription: any,
    opts?: { transaction?: import('sequelize').Transaction }
  ) {
    const subscription = await subscriptionRepository.findByStripeSubscriptionId(stripeSubscription.id);
    if (!subscription) {
      logger.warn(LOG.SUBSCRIPTION.SUBSCRIPTION_NOT_FOUND, {
        stripeSubscriptionId: stripeSubscription.id,
      });
      return null;
    }

    const updateData: any = {
      status: stripeSubscription.status as any,
      cancel_at_period_end: stripeSubscription.cancel_at_period_end || false,
    };

    if (stripeSubscription.current_period_start) {
      updateData.current_period_start = new Date(stripeSubscription.current_period_start * 1000);
    }
    if (stripeSubscription.current_period_end) {
      updateData.current_period_end = new Date(stripeSubscription.current_period_end * 1000);
    }

    await subscriptionRepository.updateByStripeSubscriptionId(
      stripeSubscription.id,
      updateData,
      opts
    );

    logger.info(LOG.SUBSCRIPTION.ACTION_UPDATED_FROM_WEBHOOK, {
      subscriptionId: subscription.id,
      merchantId: subscription.merchant_id,
      status: stripeSubscription.status,
      oldStatus: subscription.status,
    });

    return subscription;
  }
}

export default new SubscriptionService();
