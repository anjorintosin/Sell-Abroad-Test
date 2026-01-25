import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

interface EnvironmentConfig {
  node_env: string;
  port: number;
  db: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
  };
  stripe: {
    secretKey: string;
    webhookSecret: string;
    webhookSecretDev?: string;
    planId: string;
    priceId: string;
  };
  jwt: {
    secret: string;
    expiresIn: string;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    auth: {
      user: string;
      pass: string;
    };
    from: {
      email: string;
      name: string;
    };
  };
  frontend_url?: string;
}

const env: EnvironmentConfig = {
  node_env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'sellabroad_test',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    webhookSecretDev: process.env.STRIPE_WEBHOOK_SECRET_DEV,
    planId: process.env.STRIPE_PLAN_ID || 'price_test',
    priceId: process.env.STRIPE_PRICE_ID || 'price_test',
  },
  jwt: {
    secret: (() => {
      const secret = process.env.JWT_SECRET;
      const isProd = (process.env.NODE_ENV || 'development') === 'production';
      if (!secret || secret.trim() === '' || secret === 'your-secret-key') {
        if (isProd) {
          throw new Error('JWT_SECRET must be set to a secure value in production. Do not use default or empty.');
        }
        return secret || 'your-secret-key';
      }
      return secret;
    })(),
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
    from: {
      email: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'noreply@sellabroad.com',
      name: process.env.SMTP_FROM_NAME || 'SellAbroad',
    },
  },
  frontend_url: process.env.FRONTEND_URL,
};

export default env;
