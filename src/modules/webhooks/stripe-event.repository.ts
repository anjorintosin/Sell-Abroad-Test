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

  async markAsProcessed(id: string): Promise<void> {
    const event = await StripeEvent.findByPk(id);
    if (event) {
      await event.update({
        processed: true,
        processed_at: new Date(),
      });
    }
  }
}

export default new StripeEventRepository();
