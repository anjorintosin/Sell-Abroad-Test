export const ORDER_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  PAYMENT_FAILED: 'payment_failed',
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const SUBSCRIPTION_STATUS = {
  ACTIVE: 'active',
  PAST_DUE: 'past_due',
  CANCELED: 'canceled',
  UNPAID: 'unpaid',
  TRIALING: 'trialing',
  INCOMPLETE: 'incomplete',
} as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUS)[keyof typeof SUBSCRIPTION_STATUS];

export const SUBSCRIPTION_CONFLICT_MESSAGES: Record<string, string> = {
  [SUBSCRIPTION_STATUS.ACTIVE]:
    'You already have an active subscription. Please cancel your current subscription before creating a new one.',
  [SUBSCRIPTION_STATUS.PAST_DUE]:
    'You have a subscription with a past due payment. Please update your payment method or pay the outstanding balance before creating a new subscription.',
  [SUBSCRIPTION_STATUS.UNPAID]:
    'You have an unpaid subscription. Please resolve the payment issue before creating a new subscription.',
  [SUBSCRIPTION_STATUS.TRIALING]:
    'You are currently on a trial subscription. Please wait for the trial to end or cancel it before creating a new subscription.',
  [SUBSCRIPTION_STATUS.INCOMPLETE]:
    'You have an incomplete subscription. Please complete the payment process or cancel it before creating a new subscription.',
};

export const SUBSCRIPTION_CONFLICT_ACTION =
  'Cancel your current subscription or resolve any payment issues before creating a new one.';

export const STRIPE_EVENT = {
  INVOICE_PAYMENT_PAID: 'invoice_payment.paid',
  INVOICE_PAYMENT_SUCCEEDED: 'invoice.payment_succeeded',
  INVOICE_PAYMENT_FAILED: 'invoice.payment_failed',
  CUSTOMER_SUBSCRIPTION_UPDATED: 'customer.subscription.updated',
} as const;

export const QUEUE = {
  WEBHOOK_PROCESSING: 'webhook-processing',
} as const;

export const JOB_NAME = {
  PROCESS_WEBHOOK: 'process-webhook',
} as const;

export const INVOICE_STATUS = {
  DRAFT: 'draft',
  PAID: 'paid',
} as const;

export const DEFAULT_BILLING_BASE_URL = 'https://app.sellabroad.com';
export const BILLING_PATH = '/settings/billing';

export const LOG = {
  ORDER: {
    ACTION_CREATED: '[ORDER] action=created',
    ORDER_NOT_FOUND_BY_INVOICE: '[ORDER] order_not_found_by_invoice',
    ACTION_UPDATED_BY_INVOICE: '[ORDER] action=updated_by_invoice',
    FILTERING_SUBSCRIPTION_ORDER: '[ORDER] filtering_subscription_order',
    FAILED_TO_CHECK_INVOICE_FOR_SUBSCRIPTION: '[ORDER] failed_to_check_invoice_for_subscription',
    STRIPE_CUSTOMER_CREATED_FOR_INVOICE: '[ORDER] stripe_customer_created_for_invoice',
    INVOICE_CREATED_FOR_ORDER: '[ORDER] invoice_created_for_order',
    CREATING_INVOICE_FOR_CHECKOUT_URL: '[ORDER] creating_invoice_for_checkout_url',
    FINALIZING_DRAFT_INVOICE: '[ORDER] finalizing_draft_invoice',
    CHECKOUT_URL_FROM_INVOICE: '[ORDER] checkout_url_from_invoice',
    INVOICE_ALREADY_PAID: '[ORDER] invoice_already_paid',
    INVOICE_NO_HOSTED_URL: '[ORDER] invoice_no_hosted_url',
    FAILED_TO_RETRIEVE_INVOICE: '[ORDER] failed_to_retrieve_invoice',
    FAILED_TO_GET_CHECKOUT_URL: '[ORDER] failed_to_get_checkout_url',
  },
  SUBSCRIPTION: {
    INVALID_PRICE_ID: '[SUBSCRIPTION] invalid_price_id',
    USING_HOSTED_INVOICE_URL: '[SUBSCRIPTION] using_hosted_invoice_url',
    NO_HOSTED_INVOICE_URL_AVAILABLE: '[SUBSCRIPTION] no_hosted_invoice_url_available',
    FAILED_TO_GET_PAYMENT_URL: '[SUBSCRIPTION] failed_to_get_payment_url',
    ACTION_CREATED: '[SUBSCRIPTION] action=created',
    SUBSCRIPTION_NOT_FOUND: '[SUBSCRIPTION] subscription_not_found',
    ACTION_UPDATED_FROM_WEBHOOK: '[SUBSCRIPTION] action=updated_from_webhook',
  },
  MERCHANT: {
    ACTION_SIGNUP: '[MERCHANT] action=signup',
    ACTION_LOGIN: '[MERCHANT] action=login',
    ACTION_STRIPE_CUSTOMER_CREATED: '[MERCHANT] action=stripe_customer_created',
  },
  WEBHOOK: {
    DEVELOPMENT_MODE_NO_WEBHOOK_SECRET: '[WEBHOOK] development_mode=no_webhook_secret_configured',
    DEVELOPMENT_MODE_SIGNATURE_SKIPPED: '[WEBHOOK] development_mode=signature_verification_skipped',
    FAILED_TO_PARSE_PAYLOAD: '[WEBHOOK] failed_to_parse_payload',
    WEBHOOK_SECRET_NOT_CONFIGURED: '[WEBHOOK] webhook_secret_not_configured',
    SIGNATURE_VERIFIED: '[WEBHOOK] signature_verified',
    DEVELOPMENT_MODE_VERIFICATION_FAILED_FALLBACK:
      '[WEBHOOK] development_mode=signature_verification_failed_graceful_fallback',
    FAILED_TO_PARSE_AFTER_VERIFICATION: '[WEBHOOK] failed_to_parse_payload_after_verification_failure',
    SIGNATURE_VERIFICATION_FAILED: '[WEBHOOK] signature_verification_failed',
    EVENT_ALREADY_PROCESSED: '[WEBHOOK] event_already_processed',
    EVENT_PERSISTED: '[WEBHOOK] event=persisted',
    EVENT_INVOICE_PAYMENT_SUCCEEDED: '[WEBHOOK] event=invoice.payment_succeeded',
    SUBSCRIPTION_FOUND_UPDATING: '[WEBHOOK] subscription_found_updating',
    SUBSCRIPTION_UPDATED_SUCCESSFULLY: '[WEBHOOK] subscription_updated_successfully',
    SUBSCRIPTION_UPDATE_FAILED: '[WEBHOOK] subscription_update_failed',
    SUBSCRIPTION_NOT_FOUND_FOR_INVOICE: '[WEBHOOK] subscription_not_found_for_invoice',
    ORDER_PAID: '[WEBHOOK] order=paid',
    ORDER_NOT_FOUND_FOR_INVOICE: '[WEBHOOK] order_not_found_for_invoice',
    SKIPPING_ORDER_CREATION_FOR_SUBSCRIPTION: '[WEBHOOK] skipping_order_creation_for_subscription',
    MISSING_CUSTOMER_ID_ON_INVOICE: '[WEBHOOK] missing_customer_id_on_invoice',
    MERCHANT_SUBSCRIPTION_ACTIVATED: '[WEBHOOK] merchant=subscription_activated',
    EVENT_INVOICE_PAYMENT_FAILED: '[WEBHOOK] event=invoice.payment_failed',
    ORDER_PAYMENT_FAILED: '[WEBHOOK] order=payment_failed',
    MERCHANT_SUBSCRIPTION_PAST_DUE: '[WEBHOOK] merchant=subscription_past_due',
    EVENT_SUBSCRIPTION_UPDATED: '[WEBHOOK] event=customer.subscription.updated',
    EVENT_UNHANDLED: '[WEBHOOK] event=unhandled',
    EVENT_PROCESSING_FAILED: '[WEBHOOK] event=processing_failed',
    EVENT_ENQUEUED: '[WEBHOOK] event=enqueued',
    HANDLER_ERROR: '[WEBHOOK] handler=error',
  },
  WORKER: {
    JOB_STARTED: '[WORKER] job=started',
    JOB_COMPLETED: '[WORKER] job=completed',
    JOB_FAILED: '[WORKER] job=failed',
    WEBHOOK_WORKER_STARTED: '[WORKER] webhook_worker=started',
    WEBHOOK_WORKER_STOPPED: '[WORKER] webhook_worker=stopped',
  },
  NOTIFICATION: {
    PAYMENT_FAILED_EMAIL_SENT: '[NOTIFICATION] payment_failed_email_sent',
    PAYMENT_FAILED_EMAIL_ERROR: '[NOTIFICATION] payment_failed_email_error',
    PAYMENT_SUCCEEDED_EMAIL_SENT: '[NOTIFICATION] payment_succeeded_email_sent',
    PAYMENT_SUCCEEDED_EMAIL_ERROR: '[NOTIFICATION] payment_succeeded_email_error',
  },
  QUEUE: {
    ERROR: '[QUEUE] error',
  },
} as const;

export const VALIDATION = {
  ORDER: {
    AMOUNT_POSITIVE: 'Amount must be a positive number',
    AMOUNT_PRECISION: 'Amount must have at most 2 decimal places',
    AMOUNT_REQUIRED: 'Amount is required',
    CURRENCY_LENGTH: 'Currency must be a 3-letter ISO code',
  },
} as const;

export const WEBHOOK_MESSAGES = {
  NO_ORDER_FOR_INVOICE:
    'Invoice payment succeeded but no order found. This should not happen as orders are created with invoices.',
  NO_ORDER_FOR_INVOICE_FAILED:
    'Invoice payment failed but no order found. This should not happen as orders are created with invoices.',
  SUBSCRIPTION_INVOICES_TRACKED:
    'Subscription invoices are tracked via subscriptions, not orders',
  INVOICE_PAYMENT_PAID_MISSING_INVOICE: 'invoice_payment.paid missing invoice id',
  INVALID_STRIPE_EVENT_STRUCTURE: 'Invalid Stripe event structure',
  INVALID_WEBHOOK_PAYLOAD: 'Invalid webhook payload format',
  WEBHOOK_SECRET_NOT_CONFIGURED: 'Webhook secret not configured',
  INVALID_SIGNATURE_AND_PAYLOAD: 'Invalid webhook signature and payload format',
  INVALID_WEBHOOK_SIGNATURE: 'Invalid webhook signature',
  DEV_NO_SECRET_MESSAGE:
    'Webhook secret not configured. In development, copy the secret from Stripe CLI output (whsec_...) and set STRIPE_WEBHOOK_SECRET_DEV in .env',
  DEV_NO_SECRET_HINT:
    'Run: stripe listen --forward-to localhost:3000/api/webhooks/stripe and copy the webhook signing secret',
  DEV_VERIFICATION_FAILED_HINT:
    'Set STRIPE_WEBHOOK_SECRET_DEV with the secret from Stripe CLI to enable signature verification',
} as const;

export const STRIPE = {
  PAYMENT_METHOD_FAILED: 'Payment method failed',
  RESOURCE_MISSING: 'resource_missing',
  PARAM_PRICE: 'items[0][price]',
} as const;

export const SUBSCRIPTION_MESSAGES = {
  NO_HOSTED_URL:
    'Invoice does not have hosted URL. Payment must be completed via clientSecret with Stripe.js',
  PLAN_NOT_ACTIVE: 'Subscription plan is not active',
  PRICE_NOT_FOUND: (priceId: string) =>
    `Stripe price '${priceId}' does not exist. Please ensure the price ID is valid in your Stripe account.`,
  PRICE_HINT:
    'If using a subscription plan from the database, ensure the stripe_price_id matches a valid price in your Stripe account',
  CONFLICT_DEFAULT: (status: string) =>
    `You already have a subscription with status "${status}". Please cancel your current subscription before creating a new one.`,
};
