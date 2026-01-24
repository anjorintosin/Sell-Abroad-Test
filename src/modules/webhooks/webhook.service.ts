import stripe from '@config/stripe';
import env from '@config/env';
import stripeEventRepository from './stripe-event.repository';
import subscriptionService from '@modules/subscriptions/subscription.service';
import orderService from '@modules/orders/order.service';
import subscriptionRepository from '@modules/subscriptions/subscription.repository';
import merchantRepository from '@modules/merchants/merchant.repository';
import notificationsService from '@modules/notifications/notifications.service';
import logger from '@shared/utils/logger';
import { AuthenticationError } from '@shared/errors/app-error';
import Stripe from 'stripe';

class WebhookService {
  private async resolveInvoiceFromEvent(event: Stripe.Event): Promise<Stripe.Invoice> {
    const eventType = event.type as string;
    if (eventType === 'invoice_payment.paid') {
      const invoicePayment = event.data.object as any;
      const invoiceId = invoicePayment?.invoice;
      if (!invoiceId || typeof invoiceId !== 'string') {
        throw new Error('invoice_payment.paid missing invoice id');
      }
      return await stripe.invoices.retrieve(invoiceId);
    }

    return event.data.object as Stripe.Invoice;
  }

  async verifySignature(payload: string | Buffer, signature: string): Promise<Stripe.Event> {
    const isDevelopment = env.node_env === 'development';
    
    const webhookSecret = isDevelopment 
      ? (env.stripe.webhookSecretDev || env.stripe.webhookSecret)
      : env.stripe.webhookSecret;

    if (!webhookSecret || webhookSecret.trim() === '') {
      if (isDevelopment) {
        logger.warn('[WEBHOOK] development_mode=no_webhook_secret_configured', {
          message: 'Webhook secret not configured. In development, copy the secret from Stripe CLI output (whsec_...) and set STRIPE_WEBHOOK_SECRET_DEV in .env',
          hint: 'Run: stripe listen --forward-to localhost:3000/api/webhooks/stripe and copy the webhook signing secret',
        });
        
        try {
          const payloadString = Buffer.isBuffer(payload) ? payload.toString('utf8') : payload;
          const parsedBody = JSON.parse(payloadString);
          
          if (!parsedBody.id || !parsedBody.type || !parsedBody.data) {
            throw new Error('Invalid Stripe event structure');
          }
          
          logger.warn('[WEBHOOK] development_mode=signature_verification_skipped', {
            eventId: parsedBody.id,
            eventType: parsedBody.type,
          });
          
          return parsedBody as Stripe.Event;
        } catch (error: any) {
          logger.error('[WEBHOOK] failed_to_parse_payload', {
            error: error.message,
          });
          throw new AuthenticationError('Invalid webhook payload format', {
            reason: 'parse_error',
          });
        }
      } else {
        logger.error('[WEBHOOK] webhook_secret_not_configured');
        throw new AuthenticationError('Webhook secret not configured', {
          reason: 'missing_secret',
        });
      }
    }

    try {
      const event = stripe.webhooks.constructEvent(
        payload,
        signature,
        webhookSecret
      );
      
      if (isDevelopment) {
        logger.info('[WEBHOOK] signature_verified', {
          eventId: event.id,
          eventType: event.type,
        });
      }
      
      return event;
    } catch (error: any) {
      if (isDevelopment && !env.stripe.webhookSecretDev) {
        logger.warn('[WEBHOOK] development_mode=signature_verification_failed_graceful_fallback', {
          error: error.message,
          hint: 'Set STRIPE_WEBHOOK_SECRET_DEV with the secret from Stripe CLI to enable signature verification',
        });
        
        try {
          const payloadString = Buffer.isBuffer(payload) ? payload.toString('utf8') : payload;
          const parsedBody = JSON.parse(payloadString);
          
          if (!parsedBody.id || !parsedBody.type || !parsedBody.data) {
            throw new Error('Invalid Stripe event structure');
          }
          
          return parsedBody as Stripe.Event;
        } catch (parseError: any) {
          logger.error('[WEBHOOK] failed_to_parse_payload_after_verification_failure', {
            error: parseError.message,
          });
          throw new AuthenticationError('Invalid webhook signature and payload format', {
            reason: 'signature_mismatch_and_parse_error',
          });
        }
      }
      
      logger.error('[WEBHOOK] signature_verification_failed', {
        error: error.message,
        stack: error.stack,
      });
      throw new AuthenticationError('Invalid webhook signature', {
        reason: 'signature_mismatch',
      });
    }
  }

  async persistEvent(event: Stripe.Event) {
    const existingEvent = await stripeEventRepository.findByStripeEventId(event.id);
    if (existingEvent) {
      logger.info('[WEBHOOK] event_already_processed', {
        eventId: event.id,
        eventType: event.type,
      });
      return existingEvent;
    }

    const persistedEvent = await stripeEventRepository.create({
      stripe_event_id: event.id,
      event_type: event.type,
      event_data: event.data.object as any,
      processed: false,
    });

    logger.info('[WEBHOOK] event=persisted', {
      eventId: event.id,
      eventType: event.type,
    });

    return persistedEvent;
  }

  async processInvoicePaymentSucceeded(event: Stripe.Event) {
    const invoice = await this.resolveInvoiceFromEvent(event);
    const subscriptionId = invoice.subscription as string;
    const customerId = invoice.customer as string;

    logger.info('[WEBHOOK] event=invoice.payment_succeeded', {
      invoiceId: invoice.id,
      subscriptionId,
      customerId,
      amount: invoice.amount_paid,
      sourceEventType: event.type,
      sourceEventId: event.id,
    });

    if (subscriptionId) {
      const subscription = await subscriptionRepository.findByStripeSubscriptionId(subscriptionId);
      if (subscription) {
        logger.info('[WEBHOOK] subscription_found_updating', {
          subscriptionId,
          currentStatus: subscription.status,
        });
        try {
          const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
          await subscriptionService.updateFromStripeEvent(stripeSubscription);
          logger.info('[WEBHOOK] subscription_updated_successfully', {
            subscriptionId,
            newStatus: stripeSubscription.status,
          });
        } catch (error: any) {
          logger.error('[WEBHOOK] subscription_update_failed', {
            subscriptionId,
            error: error.message,
            stack: error.stack,
          });
          throw error;
        }
      } else {
        logger.warn('[WEBHOOK] subscription_not_found_for_invoice', {
          subscriptionId,
          invoiceId: invoice.id,
          customerId,
        });
      }
    }

    if (invoice.id && !subscriptionId) {
      const order = await orderService.updateByStripeInvoiceId(invoice.id, 'paid');
      
      if (order) {
        logger.info('[WEBHOOK] order=paid', {
          orderId: order.id,
          merchantId: order.merchant_id,
          invoiceId: invoice.id,
        });
      } else {
        logger.warn('[WEBHOOK] order_not_found_for_invoice', {
          invoiceId: invoice.id,
          customerId,
          message: 'Invoice payment succeeded but no order found. This should not happen as orders are created with invoices.',
        });
      }
    } else if (invoice.id && subscriptionId) {
      logger.info('[WEBHOOK] skipping_order_creation_for_subscription', {
        invoiceId: invoice.id,
        subscriptionId,
        message: 'Subscription invoices are tracked via subscriptions, not orders',
      });
    }

    if (!customerId) {
      logger.warn('[WEBHOOK] missing_customer_id_on_invoice', {
        invoiceId: invoice.id,
        subscriptionId,
        sourceEventType: event.type,
        sourceEventId: event.id,
      });
      return;
    }

    const merchant = await merchantRepository.findByStripeCustomerId(customerId);
    if (merchant) {
      logger.info('[WEBHOOK] merchant=subscription_activated', {
        merchantId: merchant.id,
        invoiceId: invoice.id,
        subscriptionId,
      });

      const amount = (invoice.amount_paid / 100).toFixed(2);
      const currency = invoice.currency.toUpperCase();

      await notificationsService.sendPaymentSucceededNotification({
        merchantName: merchant.name,
        merchantEmail: merchant.email,
        invoiceId: invoice.id || '',
        amount,
        currency,
      });
    }
  }

  async processInvoicePaymentFailed(event: Stripe.Event) {
    const invoice = await this.resolveInvoiceFromEvent(event);
    const subscriptionId = invoice.subscription as string;
    const customerId = invoice.customer as string;

    logger.info('[WEBHOOK] event=invoice.payment_failed', {
      invoiceId: invoice.id,
      subscriptionId,
      customerId,
      attemptCount: invoice.attempt_count,
      sourceEventType: event.type,
      sourceEventId: event.id,
    });

    if (subscriptionId) {
      const subscription = await subscriptionRepository.findByStripeSubscriptionId(subscriptionId);
      if (subscription) {
        logger.info('[WEBHOOK] subscription_found_updating', {
          subscriptionId,
          currentStatus: subscription.status,
        });
        try {
          const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
          await subscriptionService.updateFromStripeEvent(stripeSubscription);
          logger.info('[WEBHOOK] subscription_updated_successfully', {
            subscriptionId,
            newStatus: stripeSubscription.status,
          });
        } catch (error: any) {
          logger.error('[WEBHOOK] subscription_update_failed', {
            subscriptionId,
            error: error.message,
            stack: error.stack,
          });
          throw error;
        }
      } else {
        logger.warn('[WEBHOOK] subscription_not_found_for_invoice', {
          subscriptionId,
          invoiceId: invoice.id,
          customerId,
        });
      }
    }

    if (invoice.id && !subscriptionId) {
      const order = await orderService.updateByStripeInvoiceId(invoice.id, 'payment_failed');
      
      if (order) {
        logger.info('[WEBHOOK] order=payment_failed', {
          orderId: order.id,
          merchantId: order.merchant_id,
          invoiceId: invoice.id,
        });
      } else {
        logger.warn('[WEBHOOK] order_not_found_for_invoice', {
          invoiceId: invoice.id,
          customerId,
          message: 'Invoice payment failed but no order found. This should not happen as orders are created with invoices.',
        });
      }
    } else if (invoice.id && subscriptionId) {
      logger.info('[WEBHOOK] skipping_order_creation_for_subscription', {
        invoiceId: invoice.id,
        subscriptionId,
        message: 'Subscription invoices are tracked via subscriptions, not orders',
      });
    }

    if (!customerId) {
      logger.warn('[WEBHOOK] missing_customer_id_on_invoice', {
        invoiceId: invoice.id,
        subscriptionId,
        sourceEventType: event.type,
        sourceEventId: event.id,
      });
      return;
    }

    const merchant = await merchantRepository.findByStripeCustomerId(customerId);
    if (merchant) {
      logger.info('[WEBHOOK] merchant=subscription_past_due', {
        merchantId: merchant.id,
        invoiceId: invoice.id,
        subscriptionId,
      });

      const failureReason = (invoice as any).last_payment_error?.message || 'Payment method failed';
      const amount = (invoice.amount_due / 100).toFixed(2);
      const currency = invoice.currency.toUpperCase();

      await notificationsService.sendPaymentFailedNotification({
        merchantName: merchant.name,
        merchantEmail: merchant.email,
        invoiceId: invoice.id || '',
        amount,
        currency,
        attemptCount: invoice.attempt_count || 1,
        failureReason,
      });
    }
  }


  async processSubscriptionUpdated(event: Stripe.Event) {
    const subscription = event.data.object as Stripe.Subscription;

    logger.info('[WEBHOOK] event=customer.subscription.updated', {
      subscriptionId: subscription.id,
      status: subscription.status,
      customerId: subscription.customer as string,
    });

    await subscriptionService.updateFromStripeEvent(subscription);
  }


  async processEvent(event: Stripe.Event) {
    const transaction = await stripeEventRepository.findByStripeEventId(event.id);
    if (transaction && transaction.processed) {
      logger.info('[WEBHOOK] event=already_processed', {
        eventId: event.id,
        eventType: event.type,
      });
      return;
    }

    try {
      const eventType = event.type as string;
      if (eventType === 'invoice_payment.paid' || eventType === 'invoice.payment_succeeded') {
        await this.processInvoicePaymentSucceeded(event);
      } else {
        switch (event.type) {
          case 'invoice.payment_failed':
            await this.processInvoicePaymentFailed(event);
            break;
          case 'customer.subscription.updated':
            await this.processSubscriptionUpdated(event);
            break;
          default:
            logger.info('[WEBHOOK] event=unhandled', {
              eventId: event.id,
              eventType: event.type,
            });
        }
      }

      if (transaction) {
        await stripeEventRepository.markAsProcessed(transaction.id);
      }
    } catch (error: any) {
      logger.error('[WEBHOOK] event=processing_failed', {
        eventId: event.id,
        eventType: event.type,
        error: error.message,
        stack: error.stack,
      });
      throw error;
    }
  }
}

export default new WebhookService();
