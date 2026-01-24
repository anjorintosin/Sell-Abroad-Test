import Merchant from './merchant.model';
import { Op } from 'sequelize';

class MerchantRepository {
  async create(data: {
    email: string;
    password_hash: string;
    name: string;
  }): Promise<Merchant> {
    return Merchant.create(data);
  }

  async findById(id: string): Promise<Merchant | null> {
    return Merchant.findByPk(id);
  }

  async findByEmail(email: string): Promise<Merchant | null> {
    return Merchant.findOne({ where: { email } });
  }

  async findByStripeCustomerId(stripeCustomerId: string): Promise<Merchant | null> {
    return Merchant.findOne({ where: { stripe_customer_id: stripeCustomerId } });
  }

  async update(id: string, data: Partial<Merchant>): Promise<Merchant> {
    const merchant = await Merchant.findByPk(id);
    if (!merchant) {
      throw new Error('Merchant not found');
    }
    await merchant.update(data);
    return merchant;
  }
}

export default new MerchantRepository();
