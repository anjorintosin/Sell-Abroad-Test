import merchantRepository from './merchant.repository';
import { hashPassword, comparePassword } from '@shared/utils/encryption';
import { generateToken } from '@shared/utils/jwt.helper';
import logger from '@shared/utils/logger';
import { ConflictError, AuthenticationError, NotFoundError } from '@shared/errors/app-error';
import stripe from '@config/stripe';
import { LOG } from '@shared/constants';

class MerchantService {
  async signup(data: { email: string; password: string; name: string }) {
    const existingMerchant = await merchantRepository.findByEmail(data.email);
    if (existingMerchant) {
      throw new ConflictError('Merchant with this email already exists', {
        email: data.email,
      });
    }

    const password_hash = await hashPassword(data.password);

    const merchant = await merchantRepository.create({
      email: data.email,
      password_hash,
      name: data.name,
    });

    const token = generateToken({
      id: merchant.id,
      email: merchant.email,
    });

    logger.info(LOG.MERCHANT.ACTION_SIGNUP, {
      merchantId: merchant.id,
      email: merchant.email,
      action: 'merchant_registered',
    });

    return {
      token,
      merchant: {
        id: merchant.id,
        email: merchant.email,
        name: merchant.name,
      },
    };
  }

  async login(email: string, password: string) {
    const merchant = await merchantRepository.findByEmail(email);
    if (!merchant) {
      throw new AuthenticationError('Invalid credentials', {
        email,
        reason: 'merchant_not_found',
      });
    }

    const isPasswordValid = await comparePassword(password, merchant.password_hash);
    if (!isPasswordValid) {
      throw new AuthenticationError('Invalid credentials', {
        email,
        reason: 'invalid_password',
      });
    }

    const token = generateToken({
      id: merchant.id,
      email: merchant.email,
    });

    logger.info(LOG.MERCHANT.ACTION_LOGIN, {
      merchantId: merchant.id,
      email: merchant.email,
      action: 'merchant_logged_in',
    });

    return {
      token,
      merchant: {
        id: merchant.id,
        email: merchant.email,
        name: merchant.name,
      },
    };
  }

  async getOrCreateStripeCustomer(merchantId: string, email: string, name: string): Promise<string> {
    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new NotFoundError('Merchant', { merchantId });
    }

    if (merchant.stripe_customer_id) {
      return merchant.stripe_customer_id;
    }

    const customer = await stripe.customers.create({
      email,
      name,
      metadata: {
        merchant_id: merchantId,
      },
    });

    await merchantRepository.update(merchantId, {
      stripe_customer_id: customer.id,
    });

    logger.info(LOG.MERCHANT.ACTION_STRIPE_CUSTOMER_CREATED, {
      merchantId,
      stripeCustomerId: customer.id,
    });

    return customer.id;
  }

  async getProfile(merchantId: string) {
    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new NotFoundError('Merchant', { merchantId });
    }

    return {
      id: merchant.id,
      email: merchant.email,
      name: merchant.name,
      stripe_customer_id: merchant.stripe_customer_id,
      created_at: merchant.created_at,
    };
  }
}

export default new MerchantService();
