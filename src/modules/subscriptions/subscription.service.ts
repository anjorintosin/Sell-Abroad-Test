import subscriptionRepository from './subscription.repository';
import subscriptionPlanRepository from './subscription-plan.repository';
import merchantRepository from '@modules/merchants/merchant.repository';
import stripe from '@config/stripe';
import env from '@config/env';
import logger from '@shared/utils/logger';
import { NotFoundError, ConflictError, AuthorizationError } from '@shared/errors/app-error';

class SubscriptionService {
  async create(merchantId: string, planId?: string) {
    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new NotFoundError('Merchant', { merchantId });
    }

    const existingSubscription = await subscriptionRepository.findByMerchantId(merchantId);
    if (existingSubscription && existingSubscription.status !== 'canceled') {
      const statusMessages: Record<string, string> = {
        active: 'You already have an active subscription. Please cancel your current subscription before creating a new one.',
        past_due: 'You have a subscription with a past due payment. Please update your payment method or pay the outstanding balance before creating a new subscription.',
        unpaid: 'You have an unpaid subscription. Please resolve the payment issue before creating a new subscription.',
        trialing: 'You are currently on a trial subscription. Please wait for the trial to end or cancel it before creating a new subscription.',
        incomplete: 'You have an incomplete subscription. Please complete the payment process or cancel it before creating a new subscription.',
      };

      const message = statusMessages[existingSubscription.status] || 
        `You already have a subscription with status "${existingSubscription.status}". Please cancel your current subscription before creating a new one.`;

      throw new ConflictError(message, {
        merchantId,
        existingSubscriptionId: existingSubscription.id,
        status: existingSubscription.status,
        action: 'Cancel your current subscription or resolve any payment issues before creating a new one.',
      });
    }

    let priceId = env.stripe.priceId;
    if (planId) {
      const plan = await subscriptionPlanRepository.findById(planId);
      if (!plan) {
        throw new NotFoundError('Subscription plan', { planId });
      }
      if (!plan.is_active) {
        throw new ConflictError('Subscription plan is not active', { planId });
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

      logger.info('[MERCHANT] action=stripe_customer_created', {
        merchantId,
        stripeCustomerId: customer.id,
      });
    }

    const setupIntent = await stripe.setupIntents.create({
      customer: stripeCustomerId,
      payment_method_types: ['card'],
      usage: 'off_session',
    });

    let subscription;
    try {
      subscription = await stripe.subscriptions.create({
        customer: stripeCustomerId,
        items: [{ price: priceId }],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        expand: ['latest_invoice.payment_intent'],
      });
    } catch (error: any) {
      if (error.code === 'resource_missing' && error.param === 'items[0][price]') {
        logger.error('[SUBSCRIPTION] invalid_price_id', {
          merchantId,
          priceId,
          planId,
          error: error.message,
        });
        throw new NotFoundError(`Stripe price '${priceId}' does not exist. Please ensure the price ID is valid in your Stripe account.`, {
          priceId,
          planId,
          hint: 'If using a subscription plan from the database, ensure the stripe_price_id matches a valid price in your Stripe account',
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
    } else if (setupIntent.status === 'requires_action') {
      clientSecret = setupIntent.client_secret;
    }

    if (subscription.status === 'incomplete' && invoice?.id) {
      try {
        let finalInvoice = invoice;
        
        if (invoice.status === 'draft') {
          finalInvoice = await stripe.invoices.finalizeInvoice(invoice.id);
        } else if (typeof invoice === 'string') {
          finalInvoice = await stripe.invoices.retrieve(invoice);
        } else {
          finalInvoice = await stripe.invoices.retrieve(invoice.id);
        }

        if (finalInvoice.hosted_invoice_url) {
          checkoutUrl = finalInvoice.hosted_invoice_url;
          logger.info('[SUBSCRIPTION] using_hosted_invoice_url', {
            merchantId,
            subscriptionId: subscription.id,
            invoiceId: finalInvoice.id,
          });
        } else {
          logger.warn('[SUBSCRIPTION] no_hosted_invoice_url_available', {
            merchantId,
            subscriptionId: subscription.id,
            invoiceId: finalInvoice.id,
            invoiceStatus: finalInvoice.status,
            message: 'Invoice does not have hosted URL. Payment must be completed via clientSecret with Stripe.js',
          });
        }
      } catch (error: any) {
        logger.error('[SUBSCRIPTION] failed_to_get_payment_url', {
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

    logger.info('[SUBSCRIPTION] action=created', {
      merchantId,
      subscriptionId: subscription.id,
      status: subscription.status,
    });


    const requires3DS = !!clientSecret;
    const requiresPayment = subscription.status === 'incomplete';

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

  async updateFromStripeEvent(stripeSubscription: any) {
    const subscription = await subscriptionRepository.findByStripeSubscriptionId(stripeSubscription.id);
    if (!subscription) {
      logger.warn('[SUBSCRIPTION] subscription_not_found', {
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

    await subscriptionRepository.updateByStripeSubscriptionId(stripeSubscription.id, updateData);

    logger.info('[SUBSCRIPTION] action=updated_from_webhook', {
      subscriptionId: subscription.id,
      merchantId: subscription.merchant_id,
      status: stripeSubscription.status,
      oldStatus: subscription.status,
    });

    return subscription;
  }
}

export default new SubscriptionService();
