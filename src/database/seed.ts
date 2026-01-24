import sequelize from '@config/database';
import subscriptionPlanRepository from '@modules/subscriptions/subscription-plan.repository';
import logger from '@shared/utils/logger';
import stripe from '@config/stripe';
import env from '@config/env';

interface PlanData {
  productName: string;
  productDescription?: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  interval: 'month' | 'year' | 'week' | 'day';
  interval_count: number;
  is_active: boolean;
}

const subscriptionPlans: PlanData[] = [
  {
    productName: 'Basic Plan',
    productDescription: 'Subscription plans for small businesses',
    name: 'Basic Plan',
    description: 'Perfect for small businesses getting started',
    amount: 29.99,
    currency: 'usd',
    interval: 'month',
    interval_count: 1,
    is_active: true,
  },
  {
    productName: 'Basic Plan',
    productDescription: 'Subscription plans for small businesses',
    name: 'Basic Plan (Yearly)',
    description: 'Basic plan with annual billing - Save 20%',
    amount: 287.90,
    currency: 'usd',
    interval: 'year',
    interval_count: 1,
    is_active: true,
  },
  {
    productName: 'Pro Plan',
    productDescription: 'Subscription plans for growing businesses',
    name: 'Pro Plan',
    description: 'For growing businesses with advanced features',
    amount: 99.99,
    currency: 'usd',
    interval: 'month',
    interval_count: 1,
    is_active: true,
  },
  {
    productName: 'Pro Plan',
    productDescription: 'Subscription plans for growing businesses',
    name: 'Pro Plan (Yearly)',
    description: 'Pro plan with annual billing - Save 20%',
    amount: 959.90,
    currency: 'usd',
    interval: 'year',
    interval_count: 1,
    is_active: true,
  },
  {
    productName: 'Enterprise Plan',
    productDescription: 'Subscription plans for large organizations',
    name: 'Enterprise Plan',
    description: 'For large organizations with custom needs',
    amount: 299.99,
    currency: 'usd',
    interval: 'month',
    interval_count: 1,
    is_active: true,
  },
];

async function getOrCreateProduct(productName: string, description?: string): Promise<string> {
  try {
    const products = await stripe.products.list({
      limit: 100,
    });

    const existingProduct = products.data.find(
      (p) => p.name === productName && p.active
    );

    if (existingProduct) {
      logger.info(`Found existing Stripe product: ${productName} (${existingProduct.id})`);
      return existingProduct.id;
    }

    const product = await stripe.products.create({
      name: productName,
      description: description || `${productName} subscription`,
      active: true,
    });

    logger.info(`Created Stripe product: ${productName} (${product.id})`);
    return product.id;
  } catch (error: any) {
    logger.error(`Error creating/getting Stripe product ${productName}:`, error);
    throw error;
  }
}

async function getOrCreatePrice(
  productId: string,
  amount: number,
  currency: string,
  interval: 'month' | 'year' | 'week' | 'day',
  intervalCount: number
): Promise<string> {
  try {
    const prices = await stripe.prices.list({
      product: productId,
      limit: 100,
    });

    const existingPrice = prices.data.find(
      (p) =>
        p.unit_amount === Math.round(amount * 100) &&
        p.currency === currency &&
        p.recurring?.interval === interval &&
        p.recurring?.interval_count === intervalCount &&
        p.active
    );

    if (existingPrice) {
      logger.info(`Found existing Stripe price: ${existingPrice.id} (${amount} ${currency}/${interval})`);
      return existingPrice.id;
    }

    const price = await stripe.prices.create({
      product: productId,
      unit_amount: Math.round(amount * 100),
      currency: currency,
      recurring: {
        interval: interval,
        interval_count: intervalCount,
      },
      active: true,
    });

    logger.info(`Created Stripe price: ${price.id} (${amount} ${currency}/${interval})`);
    return price.id;
  } catch (error: any) {
    logger.error(`Error creating/getting Stripe price:`, error);
    throw error;
  }
}

async function seedSubscriptionPlans() {
  try {
    if (!env.stripe.secretKey || env.stripe.secretKey.trim() === '') {
      logger.error('❌ STRIPE_SECRET_KEY is not set in environment variables');
      logger.error('   Please set STRIPE_SECRET_KEY in your .env file to create Stripe products and prices');
      process.exit(1);
    }

    await sequelize.authenticate();
    logger.info('Database connection established for seeding');
    logger.info('🔄 Creating Stripe products and prices...');

    const productCache: Record<string, string> = {};
    let created = 0;
    let skipped = 0;

    for (const planData of subscriptionPlans) {
      try {
        let productId = productCache[planData.productName];
        if (!productId) {
          productId = await getOrCreateProduct(planData.productName, planData.productDescription);
          productCache[planData.productName] = productId;
        }

        const priceId = await getOrCreatePrice(
          productId,
          planData.amount,
          planData.currency,
          planData.interval,
          planData.interval_count
        );

        const existingPlan = await subscriptionPlanRepository.findByStripePriceId(priceId);
        
        if (existingPlan) {
          logger.info(`Plan with price ${priceId} already exists in database, skipping`);
          skipped++;
          continue;
        }

        await subscriptionPlanRepository.create({
          stripe_price_id: priceId,
          stripe_product_id: productId,
          name: planData.name,
          description: planData.description,
          amount: planData.amount,
          currency: planData.currency,
          interval: planData.interval,
          interval_count: planData.interval_count,
          is_active: planData.is_active,
        });

        logger.info(`✅ Created subscription plan: ${planData.name} (Price: ${priceId})`);
        created++;
      } catch (error: any) {
        logger.error(`Error processing plan ${planData.name}:`, error);
        throw error;
      }
    }

    logger.info(`\n✨ Seeding completed: ${created} plans created, ${skipped} plans skipped`);
    logger.info('✅ All subscription plans are now linked to real Stripe products and prices!');
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    logger.error('Seeding failed:', error);
    await sequelize.close().catch(() => {});
    process.exit(1);
  }
}

seedSubscriptionPlans();
