import Subscription from './subscription.model';
import { Op } from 'sequelize';

class SubscriptionRepository {
  async create(data: {
    merchant_id: string;
    stripe_subscription_id: string;
    stripe_customer_id: string;
    status: 'active' | 'past_due' | 'canceled' | 'unpaid' | 'trialing' | 'incomplete';
    current_period_start: Date;
    current_period_end: Date;
    cancel_at_period_end?: boolean;
  }): Promise<Subscription> {
    return Subscription.create({
      merchant_id: data.merchant_id,
      stripe_subscription_id: data.stripe_subscription_id,
      stripe_customer_id: data.stripe_customer_id,
      status: data.status,
      current_period_start: data.current_period_start,
      current_period_end: data.current_period_end,
      cancel_at_period_end: data.cancel_at_period_end !== undefined ? data.cancel_at_period_end : false,
    });
  }

  async findById(id: string): Promise<Subscription | null> {
    return Subscription.findByPk(id);
  }

  async findByMerchantId(merchantId: string): Promise<Subscription | null> {
    return Subscription.findOne({
      where: { merchant_id: merchantId },
      order: [['created_at', 'DESC']],
    });
  }

  async findByStripeSubscriptionId(stripeSubscriptionId: string): Promise<Subscription | null> {
    return Subscription.findOne({ where: { stripe_subscription_id: stripeSubscriptionId } });
  }

  async update(id: string, data: Partial<Subscription>): Promise<Subscription> {
    const subscription = await Subscription.findByPk(id);
    if (!subscription) {
      throw new Error('Subscription not found');
    }
    await subscription.update(data);
    return subscription;
  }

  async updateByStripeSubscriptionId(
    stripeSubscriptionId: string,
    data: Partial<Subscription>,
    opts?: { transaction?: import('sequelize').Transaction }
  ): Promise<Subscription | null> {
    const subscription = await Subscription.findOne({
      where: { stripe_subscription_id: stripeSubscriptionId },
      ...(opts?.transaction && { transaction: opts.transaction }),
    });
    if (!subscription) {
      return null;
    }
    await subscription.update(data, opts?.transaction ? { transaction: opts.transaction } : {});
    return subscription;
  }
}

export default new SubscriptionRepository();
