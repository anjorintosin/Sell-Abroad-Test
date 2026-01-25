import Order from './order.model';
import { ORDER_STATUS } from '@shared/constants';
import type { OrderStatus } from '@shared/constants';

class OrderRepository {
  async create(data: {
    merchant_id: string;
    amount: number;
    currency: string;
    status?: OrderStatus;
    stripe_invoice_id?: string;
  }): Promise<Order> {
    return Order.create({
      merchant_id: data.merchant_id,
      amount: data.amount,
      currency: data.currency,
      status: data.status || ORDER_STATUS.PENDING,
      stripe_invoice_id: data.stripe_invoice_id,
    });
  }

  async findById(id: string): Promise<Order | null> {
    return Order.findByPk(id);
  }

  async findByMerchantId(merchantId: string): Promise<Order[]> {
    return Order.findAll({
      where: { merchant_id: merchantId },
      order: [['created_at', 'DESC']],
    });
  }

  async findByStripeInvoiceId(stripeInvoiceId: string): Promise<Order | null> {
    return Order.findOne({ where: { stripe_invoice_id: stripeInvoiceId } });
  }

  async update(id: string, data: Partial<Order>): Promise<Order> {
    const order = await Order.findByPk(id);
    if (!order) {
      throw new Error('Order not found');
    }
    await order.update(data);
    return order;
  }

  async updateByStripeInvoiceId(
    stripeInvoiceId: string,
    data: Partial<Order>,
    opts?: { transaction?: import('sequelize').Transaction }
  ): Promise<Order | null> {
    const order = await Order.findOne({
      where: { stripe_invoice_id: stripeInvoiceId },
      ...(opts?.transaction && { transaction: opts.transaction }),
    });
    if (!order) {
      return null;
    }
    await order.update(data, opts?.transaction ? { transaction: opts.transaction } : {});
    return order;
  }
}

export default new OrderRepository();
