import SubscriptionPlan from './subscription-plan.model';

class SubscriptionPlanRepository {
  async create(data: {
    stripe_price_id: string;
    stripe_product_id?: string;
    name: string;
    description?: string;
    amount: number;
    currency: string;
    interval: 'month' | 'year' | 'week' | 'day';
    interval_count?: number;
    is_active?: boolean;
  }): Promise<SubscriptionPlan> {
    return SubscriptionPlan.create({
      stripe_price_id: data.stripe_price_id,
      stripe_product_id: data.stripe_product_id,
      name: data.name,
      description: data.description,
      amount: data.amount,
      currency: data.currency,
      interval: data.interval,
      interval_count: data.interval_count || 1,
      is_active: data.is_active !== undefined ? data.is_active : true,
    });
  }

  async findById(id: string): Promise<SubscriptionPlan | null> {
    return SubscriptionPlan.findByPk(id);
  }

  async findByStripePriceId(stripePriceId: string): Promise<SubscriptionPlan | null> {
    return SubscriptionPlan.findOne({ where: { stripe_price_id: stripePriceId } });
  }

  async findActive(): Promise<SubscriptionPlan[]> {
    return SubscriptionPlan.findAll({
      where: { is_active: true },
      order: [['amount', 'ASC']],
    });
  }

  async update(id: string, data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> {
    const plan = await SubscriptionPlan.findByPk(id);
    if (!plan) {
      throw new Error('Subscription plan not found');
    }
    await plan.update(data);
    return plan;
  }
}

export default new SubscriptionPlanRepository();
