import { Transaction } from 'sequelize';
import StripeEvent from './stripe-event.model';

class StripeEventRepository {
  async create(data: {
    stripe_event_id: string;
    event_type: string;
    event_data: Record<string, any>;
    processed?: boolean;
  }): Promise<StripeEvent> {
    return StripeEvent.create(data);
  }

  async findByStripeEventId(stripeEventId: string): Promise<StripeEvent | null> {
    return StripeEvent.findOne({ where: { stripe_event_id: stripeEventId } });
  }

  async markAsProcessed(id: string, opts?: { transaction?: Transaction }): Promise<void> {
    const event = await StripeEvent.findByPk(id, opts ? { transaction: opts.transaction } : {});
    if (event) {
      await event.update(
        { processed: true, processed_at: new Date() },
        opts?.transaction ? { transaction: opts.transaction } : {}
      );
    }
  }
}

export default new StripeEventRepository();
