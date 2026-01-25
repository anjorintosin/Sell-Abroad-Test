import orderRepository from './order.repository';
import merchantRepository from '@modules/merchants/merchant.repository';
import stripe from '@config/stripe';
import logger from '@shared/utils/logger';
import { NotFoundError, AuthorizationError } from '@shared/errors/app-error';
import Order from './order.model';
import { ORDER_STATUS, INVOICE_STATUS, LOG } from '@shared/constants';
import type { OrderStatus } from '@shared/constants';

type OrderPaidStatus = typeof ORDER_STATUS.PAID | typeof ORDER_STATUS.PAYMENT_FAILED;

interface OrderResponse {
  id: string;
  merchantId?: string;
  merchant_id: string;
  amount: number;
  currency: string;
  status: OrderStatus;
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
      status: ORDER_STATUS.PENDING,
    });

    logger.info(LOG.ORDER.ACTION_CREATED, {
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

  async updateByStripeInvoiceId(
    stripeInvoiceId: string,
    status: OrderPaidStatus,
    opts?: { transaction?: import('sequelize').Transaction }
  ): Promise<Order | null> {
    const order = await orderRepository.findByStripeInvoiceId(stripeInvoiceId);
    if (!order) {
      logger.warn(LOG.ORDER.ORDER_NOT_FOUND_BY_INVOICE, {
        stripeInvoiceId,
      });
      return null;
    }

    await orderRepository.updateByStripeInvoiceId(
      stripeInvoiceId,
      { status },
      opts
    );

    logger.info(LOG.ORDER.ACTION_UPDATED_BY_INVOICE, {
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
              logger.debug(LOG.ORDER.FILTERING_SUBSCRIPTION_ORDER, {
                orderId: order.id,
                invoiceId: order.stripe_invoice_id,
                subscriptionId: invoice.subscription,
              });
              return null;
            }
          } catch (error: any) {
            logger.warn(LOG.ORDER.FAILED_TO_CHECK_INVOICE_FOR_SUBSCRIPTION, {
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
        if (order.status === ORDER_STATUS.PENDING) {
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

    const checkoutUrl = order.status === ORDER_STATUS.PENDING 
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
      logger.info(LOG.ORDER.STRIPE_CUSTOMER_CREATED_FOR_INVOICE, {
        merchantId,
        customerId: customer.id,
      });
    }

    const currency = order.currency.toLowerCase();
    const invoice = await stripe.invoices.create({
      customer: stripeCustomerId,
      currency,
      collection_method: 'charge_automatically',
      auto_advance: false,
      pending_invoice_items_behavior: 'exclude',
      metadata: {
        order_id: orderId,
        merchant_id: merchantId,
      },
      description: `Invoice for Order #${orderId.substring(0, 8)}`,
    });

    
    await stripe.invoiceItems.create({
      customer: stripeCustomerId,
      invoice: invoice.id,
      amount: Math.round(parseFloat(order.amount.toString()) * 100),
      currency,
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

    logger.info(LOG.ORDER.INVOICE_CREATED_FOR_ORDER, {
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
        logger.info(LOG.ORDER.CREATING_INVOICE_FOR_CHECKOUT_URL, {
          orderId,
          merchantId,
        });
        const invoiceResult = await this.createInvoiceForOrder(orderId, merchantId);
        return invoiceResult.invoiceUrl;
      }

      try {
        let invoice = await stripe.invoices.retrieve(order.stripe_invoice_id);
        
        if (invoice.status === INVOICE_STATUS.DRAFT) {
          logger.info(LOG.ORDER.FINALIZING_DRAFT_INVOICE, {
            orderId,
            invoiceId: order.stripe_invoice_id,
          });
          invoice = await stripe.invoices.finalizeInvoice(order.stripe_invoice_id);
        }
        
        if (invoice.hosted_invoice_url) {
          logger.info(LOG.ORDER.CHECKOUT_URL_FROM_INVOICE, {
            orderId,
            invoiceId: order.stripe_invoice_id,
            invoiceStatus: invoice.status,
          });
          return invoice.hosted_invoice_url;
        }
        
        if (invoice.status === INVOICE_STATUS.PAID) {
          logger.info(LOG.ORDER.INVOICE_ALREADY_PAID, {
            orderId,
            invoiceId: order.stripe_invoice_id,
          });
          return null;
        }
        
        logger.warn(LOG.ORDER.INVOICE_NO_HOSTED_URL, {
          orderId,
          invoiceId: order.stripe_invoice_id,
          invoiceStatus: invoice.status,
        });
        return null;
      } catch (error: any) {
        logger.error(LOG.ORDER.FAILED_TO_RETRIEVE_INVOICE, {
          orderId,
          invoiceId: order.stripe_invoice_id,
          error: error.message,
        });
        return null;
      }
    } catch (error: any) {
      logger.error(LOG.ORDER.FAILED_TO_GET_CHECKOUT_URL, {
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
