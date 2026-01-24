import orderRepository from './order.repository';
import merchantRepository from '@modules/merchants/merchant.repository';
import stripe from '@config/stripe';
import logger from '@shared/utils/logger';
import { NotFoundError, AuthorizationError } from '@shared/errors/app-error';
import Order from './order.model';

interface OrderResponse {
  id: string;
  merchantId?: string;
  merchant_id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'paid' | 'payment_failed';
  stripeInvoiceId?: string | null;
  stripe_invoice_id?: string | null;
  checkoutUrl?: string | null;
  created_at?: Date;
  updated_at?: Date;
}

class OrderService {
  async create(data: { 
    merchantId: string; 
    amount: number; 
    currency: string;
  }) {
    const order = await orderRepository.create({
      merchant_id: data.merchantId,
      amount: data.amount,
      currency: data.currency,
      status: 'pending',
    });

    logger.info('[ORDER] action=created', {
      orderId: order.id,
      merchantId: data.merchantId,
      amount: data.amount,
      currency: data.currency,
    });

    const invoiceResult = await this.createInvoiceForOrder(order.id, data.merchantId);

    return {
      id: order.id,
      merchantId: order.merchant_id,
      amount: order.amount,
      currency: order.currency,
      status: order.status,
      stripeInvoiceId: invoiceResult.invoiceId,
      checkoutUrl: invoiceResult.invoiceUrl,
    };
  }

  async findByStripeInvoiceId(stripeInvoiceId: string): Promise<Order | null> {
    return orderRepository.findByStripeInvoiceId(stripeInvoiceId);
  }

  async updateByStripeInvoiceId(stripeInvoiceId: string, status: 'paid' | 'payment_failed'): Promise<Order | null> {
    const order = await orderRepository.findByStripeInvoiceId(stripeInvoiceId);
    if (!order) {
      logger.warn('[ORDER] order_not_found_by_invoice', {
        stripeInvoiceId,
      });
      return null;
    }

    await orderRepository.updateByStripeInvoiceId(stripeInvoiceId, {
      status,
    });

    logger.info('[ORDER] action=updated_by_invoice', {
      orderId: order.id,
      merchantId: order.merchant_id,
      status,
      stripeInvoiceId,
    });

    return order;
  }

  async getByMerchantId(merchantId: string): Promise<OrderResponse[]> {
    const orders = await orderRepository.findByMerchantId(merchantId);
    
    const filteredOrdersResults = await Promise.all(
      orders.map(async (order) => {
        if (order.stripe_invoice_id) {
          try {
            const invoice = await stripe.invoices.retrieve(order.stripe_invoice_id);
            if (invoice.subscription) {
              logger.debug('[ORDER] filtering_subscription_order', {
                orderId: order.id,
                invoiceId: order.stripe_invoice_id,
                subscriptionId: invoice.subscription,
              });
              return null;
            }
          } catch (error: any) {
            logger.warn('[ORDER] failed_to_check_invoice_for_subscription', {
              orderId: order.id,
              invoiceId: order.stripe_invoice_id,
              error: error.message,
            });
          }
        }
        return order;
      })
    );

    const nonSubscriptionOrders = filteredOrdersResults.filter((order): order is Order => order !== null);
    
    const ordersWithCheckout = await Promise.all(
      nonSubscriptionOrders.map(async (order): Promise<OrderResponse> => {
        const orderData = order.toJSON() as OrderResponse;
        if (order.status === 'pending') {
          const checkoutUrl = await this.getCheckoutUrl(order.id, merchantId);
          return {
            ...orderData,
            checkoutUrl,
          };
        }
        return orderData;
      })
    );
    
    return ordersWithCheckout;
  }

  async getById(orderId: string, merchantId: string): Promise<OrderResponse> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order', { orderId });
    }
    if (order.merchant_id !== merchantId) {
      throw new AuthorizationError('Cannot access order for another merchant', {
        orderId,
        merchantId,
      });
    }

    const checkoutUrl = order.status === 'pending' 
      ? await this.getCheckoutUrl(orderId, merchantId) 
      : null;

    const orderData = order.toJSON() as OrderResponse;
    return {
      ...orderData,
      checkoutUrl,
    };
  }

  async createInvoiceForOrder(orderId: string, merchantId: string): Promise<{ invoiceId: string; invoiceUrl: string | null }> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order', { orderId });
    }

    if (order.merchant_id !== merchantId) {
      throw new AuthorizationError('Cannot create invoice for another merchant\'s order', {
        orderId,
        merchantId,
      });
    }

    if (order.stripe_invoice_id) {
      const existingInvoice = await stripe.invoices.retrieve(order.stripe_invoice_id);
      return {
        invoiceId: existingInvoice.id,
        invoiceUrl: existingInvoice.hosted_invoice_url || null,
      };
    }

    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new NotFoundError('Merchant', { merchantId });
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
      logger.info('[ORDER] stripe_customer_created_for_invoice', {
        merchantId,
        customerId: customer.id,
      });
    }

    const invoice = await stripe.invoices.create({
      customer: stripeCustomerId,
      collection_method: 'charge_automatically',
      auto_advance: false,
      metadata: {
        order_id: orderId,
        merchant_id: merchantId,
      },
      description: `Invoice for Order #${orderId.substring(0, 8)}`,
    });

    // Reduce race window: persist invoice id immediately (before finalize/webhooks)
    await orderRepository.update(orderId, {
      stripe_invoice_id: invoice.id,
    });

    await stripe.invoiceItems.create({
      customer: stripeCustomerId,
      invoice: invoice.id,
      amount: Math.round(parseFloat(order.amount.toString()) * 100),
      currency: order.currency.toLowerCase(),
      description: `Order #${orderId.substring(0, 8)}`,
      metadata: {
        order_id: orderId,
        merchant_id: merchantId,
      },
    });

    const finalizedInvoice = await stripe.invoices.finalizeInvoice(invoice.id);

    await orderRepository.update(orderId, {
      stripe_invoice_id: finalizedInvoice.id,
    });

    logger.info('[ORDER] invoice_created_for_order', {
      orderId,
      invoiceId: finalizedInvoice.id,
      merchantId,
      hostedUrl: finalizedInvoice.hosted_invoice_url,
    });

    return {
      invoiceId: finalizedInvoice.id,
      invoiceUrl: finalizedInvoice.hosted_invoice_url || null,
    };
  }

  async getCheckoutUrl(
    orderId: string, 
    merchantId: string
  ): Promise<string | null> {
    try {
      const order = await orderRepository.findById(orderId);
      if (!order) {
        return null;
      }

      if (!order.stripe_invoice_id) {
        logger.info('[ORDER] creating_invoice_for_checkout_url', {
          orderId,
          merchantId,
        });
        const invoiceResult = await this.createInvoiceForOrder(orderId, merchantId);
        return invoiceResult.invoiceUrl;
      }

      try {
        let invoice = await stripe.invoices.retrieve(order.stripe_invoice_id);
        
        if (invoice.status === 'draft') {
          logger.info('[ORDER] finalizing_draft_invoice', {
            orderId,
            invoiceId: order.stripe_invoice_id,
          });
          invoice = await stripe.invoices.finalizeInvoice(order.stripe_invoice_id);
        }
        
        if (invoice.hosted_invoice_url) {
          logger.info('[ORDER] checkout_url_from_invoice', {
            orderId,
            invoiceId: order.stripe_invoice_id,
            invoiceStatus: invoice.status,
          });
          return invoice.hosted_invoice_url;
        }
        
        if (invoice.status === 'paid') {
          logger.info('[ORDER] invoice_already_paid', {
            orderId,
            invoiceId: order.stripe_invoice_id,
          });
          return null;
        }
        
        logger.warn('[ORDER] invoice_no_hosted_url', {
          orderId,
          invoiceId: order.stripe_invoice_id,
          invoiceStatus: invoice.status,
        });
        return null;
      } catch (error: any) {
        logger.error('[ORDER] failed_to_retrieve_invoice', {
          orderId,
          invoiceId: order.stripe_invoice_id,
          error: error.message,
        });
        return null;
      }
    } catch (error: any) {
      logger.error('[ORDER] failed_to_get_checkout_url', {
        orderId,
        merchantId,
        error: error.message,
        stack: error.stack,
      });
      return null;
    }
  }
}

export default new OrderService();
