import { Transaction } from 'sequelize';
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
import {
  STRIPE_EVENT,
  ORDER_STATUS,
  LOG,
  WEBHOOK_MESSAGES,
  STRIPE as STRIPE_CONST,
} from '@shared/constants';

class WebhookService {
  private async resolveInvoiceFromEvent(event: Stripe.Event): Promise<Stripe.Invoice> {
    const eventType = event.type as string;
    if (eventType === STRIPE_EVENT.INVOICE_PAYMENT_PAID) {
      const invoicePayment = event.data.object as any;
      const invoiceId = invoicePayment?.invoice;
      if (!invoiceId || typeof invoiceId !== 'string') {
        throw new Error(WEBHOOK_MESSAGES.INVOICE_PAYMENT_PAID_MISSING_INVOICE);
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
        logger.warn(LOG.WEBHOOK.DEVELOPMENT_MODE_NO_WEBHOOK_SECRET, {
          message: WEBHOOK_MESSAGES.DEV_NO_SECRET_MESSAGE,
          hint: WEBHOOK_MESSAGES.DEV_NO_SECRET_HINT,
        });

        try {
          const payloadString = Buffer.isBuffer(payload) ? payload.toString('utf8') : payload;
          const parsedBody = JSON.parse(payloadString);

          if (!parsedBody.id || !parsedBody.type || !parsedBody.data) {
            throw new Error(WEBHOOK_MESSAGES.INVALID_STRIPE_EVENT_STRUCTURE);
          }

          logger.warn(LOG.WEBHOOK.DEVELOPMENT_MODE_SIGNATURE_SKIPPED, {
            eventId: parsedBody.id,
            eventType: parsedBody.type,
          });

          return parsedBody as Stripe.Event;
        } catch (error: any) {
          logger.error(LOG.WEBHOOK.FAILED_TO_PARSE_PAYLOAD, {
            error: error.message,
          });
          throw new AuthenticationError(WEBHOOK_MESSAGES.INVALID_WEBHOOK_PAYLOAD, {
            reason: 'parse_error',
          });
        }
      } else {
        logger.error(LOG.WEBHOOK.WEBHOOK_SECRET_NOT_CONFIGURED);
        throw new AuthenticationError(WEBHOOK_MESSAGES.WEBHOOK_SECRET_NOT_CONFIGURED, {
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
        logger.info(LOG.WEBHOOK.SIGNATURE_VERIFIED, {
          eventId: event.id,
          eventType: event.type,
        });
      }

      return event;
    } catch (error: any) {
      if (isDevelopment && !env.stripe.webhookSecretDev) {
        logger.warn(LOG.WEBHOOK.DEVELOPMENT_MODE_VERIFICATION_FAILED_FALLBACK, {
          error: error.message,
          hint: WEBHOOK_MESSAGES.DEV_VERIFICATION_FAILED_HINT,
        });

        try {
          const payloadString = Buffer.isBuffer(payload) ? payload.toString('utf8') : payload;
          const parsedBody = JSON.parse(payloadString);

          if (!parsedBody.id || !parsedBody.type || !parsedBody.data) {
            throw new Error(WEBHOOK_MESSAGES.INVALID_STRIPE_EVENT_STRUCTURE);
          }

          return parsedBody as Stripe.Event;
        } catch (parseError: any) {
          logger.error(LOG.WEBHOOK.FAILED_TO_PARSE_AFTER_VERIFICATION, {
            error: parseError.message,
          });
          throw new AuthenticationError(WEBHOOK_MESSAGES.INVALID_SIGNATURE_AND_PAYLOAD, {
            reason: 'signature_mismatch_and_parse_error',
          });
        }
      }

      logger.error(LOG.WEBHOOK.SIGNATURE_VERIFICATION_FAILED, {
        error: error.message,
        stack: error.stack,
      });
      throw new AuthenticationError(WEBHOOK_MESSAGES.INVALID_WEBHOOK_SIGNATURE, {
        reason: 'signature_mismatch',
      });
    }
  }

  async persistEvent(event: Stripe.Event) {
    const existingEvent = await stripeEventRepository.findByStripeEventId(event.id);
    if (existingEvent) {
      logger.info(LOG.WEBHOOK.EVENT_ALREADY_PROCESSED, {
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

    logger.info(LOG.WEBHOOK.EVENT_PERSISTED, {
      eventId: event.id,
      eventType: event.type,
    });

    return persistedEvent;
  }

  async processInvoicePaymentSucceeded(event: Stripe.Event, tx?: Transaction) {
    const invoice = await this.resolveInvoiceFromEvent(event);
    const subscriptionId = invoice.subscription as string;
    const customerId = invoice.customer as string;

    logger.info(LOG.WEBHOOK.EVENT_INVOICE_PAYMENT_SUCCEEDED, {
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
        logger.info(LOG.WEBHOOK.SUBSCRIPTION_FOUND_UPDATING, {
          subscriptionId,
          currentStatus: subscription.status,
        });
        try {
          const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
          await subscriptionService.updateFromStripeEvent(stripeSubscription, tx ? { transaction: tx } : undefined);
          logger.info(LOG.WEBHOOK.SUBSCRIPTION_UPDATED_SUCCESSFULLY, {
            subscriptionId,
            newStatus: stripeSubscription.status,
          });
        } catch (error: any) {
          logger.error(LOG.WEBHOOK.SUBSCRIPTION_UPDATE_FAILED, {
            subscriptionId,
            error: error.message,
            stack: error.stack,
          });
          throw error;
        }
      } else {
        logger.warn(LOG.WEBHOOK.SUBSCRIPTION_NOT_FOUND_FOR_INVOICE, {
          subscriptionId,
          invoiceId: invoice.id,
          customerId,
        });
      }
    }

    if (invoice.id && !subscriptionId) {
      const order = await orderService.updateByStripeInvoiceId(
        invoice.id,
        ORDER_STATUS.PAID,
        tx ? { transaction: tx } : undefined
      );

      if (order) {
        logger.info(LOG.WEBHOOK.ORDER_PAID, {
          orderId: order.id,
          merchantId: order.merchant_id,
          invoiceId: invoice.id,
        });
      } else {
        logger.warn(LOG.WEBHOOK.ORDER_NOT_FOUND_FOR_INVOICE, {
          invoiceId: invoice.id,
          customerId,
          message: WEBHOOK_MESSAGES.NO_ORDER_FOR_INVOICE,
        });
      }
    } else if (invoice.id && subscriptionId) {
      logger.info(LOG.WEBHOOK.SKIPPING_ORDER_CREATION_FOR_SUBSCRIPTION, {
        invoiceId: invoice.id,
        subscriptionId,
        message: WEBHOOK_MESSAGES.SUBSCRIPTION_INVOICES_TRACKED,
      });
    }

    if (!customerId) {
      logger.warn(LOG.WEBHOOK.MISSING_CUSTOMER_ID_ON_INVOICE, {
        invoiceId: invoice.id,
        subscriptionId,
        sourceEventType: event.type,
        sourceEventId: event.id,
      });
      return;
    }

    const merchant = await merchantRepository.findByStripeCustomerId(customerId);
    if (merchant) {
      logger.info(LOG.WEBHOOK.MERCHANT_SUBSCRIPTION_ACTIVATED, {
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

  async processInvoicePaymentFailed(event: Stripe.Event, tx?: Transaction) {
    const invoice = await this.resolveInvoiceFromEvent(event);
    const subscriptionId = invoice.subscription as string;
    const customerId = invoice.customer as string;

    logger.info(LOG.WEBHOOK.EVENT_INVOICE_PAYMENT_FAILED, {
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
        logger.info(LOG.WEBHOOK.SUBSCRIPTION_FOUND_UPDATING, {
          subscriptionId,
          currentStatus: subscription.status,
        });
        try {
          const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
          await subscriptionService.updateFromStripeEvent(stripeSubscription, tx ? { transaction: tx } : undefined);
          logger.info(LOG.WEBHOOK.SUBSCRIPTION_UPDATED_SUCCESSFULLY, {
            subscriptionId,
            newStatus: stripeSubscription.status,
          });
        } catch (error: any) {
          logger.error(LOG.WEBHOOK.SUBSCRIPTION_UPDATE_FAILED, {
            subscriptionId,
            error: error.message,
            stack: error.stack,
          });
          throw error;
        }
      } else {
        logger.warn(LOG.WEBHOOK.SUBSCRIPTION_NOT_FOUND_FOR_INVOICE, {
          subscriptionId,
          invoiceId: invoice.id,
          customerId,
        });
      }
    }

    if (invoice.id && !subscriptionId) {
      const order = await orderService.updateByStripeInvoiceId(
        invoice.id,
        ORDER_STATUS.PAYMENT_FAILED,
        tx ? { transaction: tx } : undefined
      );

      if (order) {
        logger.info(LOG.WEBHOOK.ORDER_PAYMENT_FAILED, {
          orderId: order.id,
          merchantId: order.merchant_id,
          invoiceId: invoice.id,
        });
      } else {
        logger.warn(LOG.WEBHOOK.ORDER_NOT_FOUND_FOR_INVOICE, {
          invoiceId: invoice.id,
          customerId,
          message: WEBHOOK_MESSAGES.NO_ORDER_FOR_INVOICE_FAILED,
        });
      }
    } else if (invoice.id && subscriptionId) {
      logger.info(LOG.WEBHOOK.SKIPPING_ORDER_CREATION_FOR_SUBSCRIPTION, {
        invoiceId: invoice.id,
        subscriptionId,
        message: WEBHOOK_MESSAGES.SUBSCRIPTION_INVOICES_TRACKED,
      });
    }

    if (!customerId) {
      logger.warn(LOG.WEBHOOK.MISSING_CUSTOMER_ID_ON_INVOICE, {
        invoiceId: invoice.id,
        subscriptionId,
        sourceEventType: event.type,
        sourceEventId: event.id,
      });
      return;
    }

    const merchant = await merchantRepository.findByStripeCustomerId(customerId);
    if (merchant) {
      logger.info(LOG.WEBHOOK.MERCHANT_SUBSCRIPTION_PAST_DUE, {
        merchantId: merchant.id,
        invoiceId: invoice.id,
        subscriptionId,
      });

      const failureReason = (invoice as any).last_payment_error?.message || STRIPE_CONST.PAYMENT_METHOD_FAILED;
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


  async processSubscriptionUpdated(event: Stripe.Event, tx?: Transaction) {
    const subscription = event.data.object as Stripe.Subscription;

    logger.info(LOG.WEBHOOK.EVENT_SUBSCRIPTION_UPDATED, {
      subscriptionId: subscription.id,
      status: subscription.status,
      customerId: subscription.customer as string,
    });

    await subscriptionService.updateFromStripeEvent(subscription, tx ? { transaction: tx } : undefined);
  }

  async processEvent(event: Stripe.Event, tx?: Transaction) {
    const persistedEvent = await stripeEventRepository.findByStripeEventId(event.id);
    if (persistedEvent && persistedEvent.processed) {
      logger.info(LOG.WEBHOOK.EVENT_ALREADY_PROCESSED, {
        eventId: event.id,
        eventType: event.type,
      });
      return;
    }

    try {
      const eventType = event.type as string;
      if (eventType === STRIPE_EVENT.INVOICE_PAYMENT_PAID || eventType === STRIPE_EVENT.INVOICE_PAYMENT_SUCCEEDED) {
        await this.processInvoicePaymentSucceeded(event, tx);
      } else {
        switch (event.type) {
          case STRIPE_EVENT.INVOICE_PAYMENT_FAILED:
            await this.processInvoicePaymentFailed(event, tx);
            break;
          case STRIPE_EVENT.CUSTOMER_SUBSCRIPTION_UPDATED:
            await this.processSubscriptionUpdated(event, tx);
            break;
          default:
            logger.info(LOG.WEBHOOK.EVENT_UNHANDLED, {
              eventId: event.id,
              eventType: event.type,
            });
        }
      }

      if (persistedEvent) {
        await stripeEventRepository.markAsProcessed(persistedEvent.id, tx ? { transaction: tx } : undefined);
      }
    } catch (error: any) {
      logger.error(LOG.WEBHOOK.EVENT_PROCESSING_FAILED, {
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
