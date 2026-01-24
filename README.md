# SellAbroad Test - Stripe Subscription System

A production-ready backend service for handling Stripe subscriptions, off-session billing, webhooks, and order lifecycle management.

## Features

- **Merchant Authentication**: JWT-based signup and login
- **Stripe Subscriptions**: Create subscriptions with SetupIntent for off-session billing
- **Webhook Processing**: Asynchronous webhook processing with BullMQ
- **Order Lifecycle**: Automatic order status updates based on payment events
- **Idempotency**: Webhook event deduplication and idempotent processing
- **Observability**: Structured logging for all operations

## Technology Stack

- **Node.js** + **TypeScript**
- **Express.js** - Web framework
- **PostgreSQL** + **Sequelize** - Database and ORM
- **Stripe** - Payment processing
- **BullMQ** + **Redis** - Job queue for async processing
- **JWT** - Authentication
- **Winston** - Structured logging
- **Swagger/OpenAPI** - API documentation
- **Joi** - Request validation
- **Nodemailer** - SMTP email notifications (Google Gmail)

## Setup Instructions

### Prerequisites

- Node.js >= 20.0.0
- PostgreSQL
- Redis
- Stripe CLI (for local webhook testing)
- Stripe test account
- Google Gmail account (for SMTP email)

### Installation

1. Clone the repository and navigate to the project:
```bash
cd sell-abroad-test
```

2. Install Node.js dependencies:
```bash
npm install
```

3. Install Stripe CLI (Required for local webhook testing):

**macOS (using Homebrew):**
```bash
brew install stripe/stripe-cli/stripe
```

**Linux:**
```bash
# Debian/Ubuntu
wget https://github.com/stripe/stripe-cli/releases/latest/download/stripe_*_linux_x86_64.tar.gz
tar -xvf stripe_*_linux_x86_64.tar.gz
sudo mv stripe /usr/local/bin/

# Or using apt (if available)
sudo apt-get install stripe
```

**Windows (using Scoop):**
```bash
scoop install stripe
```

**Or download directly:**
- Visit: https://github.com/stripe/stripe-cli/releases/latest
- Download the appropriate binary for your OS
- Extract and add to your PATH

**Verify installation:**
```bash
stripe --version
```

4. Login to Stripe CLI:
```bash
stripe login
```
This will open your browser to authenticate with your Stripe account.

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
NODE_ENV=development
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=sellabroad_test
DB_USER=postgres
DB_PASSWORD=your_password

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
STRIPE_PLAN_ID=price_test
STRIPE_PRICE_ID=price_test

JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM_EMAIL=your-email@gmail.com
SMTP_FROM_NAME=SellAbroad
FRONTEND_URL=http://localhost:5173
```

**Note:** For Gmail, you need to use an [App Password](https://myaccount.google.com/apppasswords), not your regular password. See [EMAIL_SETUP.md](./EMAIL_SETUP.md) for detailed setup instructions.

**Note:** For Stripe webhook testing, you'll need to install Stripe CLI. See [STRIPE_CLI_SETUP.md](./STRIPE_CLI_SETUP.md) for detailed installation and setup instructions.

4. Create the database:
```bash
createdb sellabroad_test
```

5. Run migrations:
```bash
npm run db:migrate
```

6. Start Redis:
```bash
redis-server
```

7. Set up Stripe webhook forwarding (in a separate terminal):

**Option A: Using Stripe CLI (Recommended for Development):**

**Step 1: Get the webhook signing secret**

You can get the webhook secret in two ways:

**Method 1: Quick way (just get the secret):**
```bash
npm run stripe:secret
```

This will output something like:
```
whsec_3f04701ae17466cc4aa4be4b5f3dcedaf4b4300bc6f98a2b059a09b1a86aa949
```

**Method 2: Get secret while forwarding (see the secret in output):**
```bash
npm run stripe:listen
# or
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

The CLI will output:
```
> Ready! Your webhook signing secret is whsec_1234567890abcdef... (^C to quit)
```

**Step 2: Add the secret to your `.env` file:**
```env
# For development (Stripe CLI)
STRIPE_WEBHOOK_SECRET_DEV=whsec_3f04701ae17466cc4aa4be4b5f3dcedaf4b4300bc6f98a2b059a09b1a86aa949

# For production/staging (from Stripe Dashboard)
STRIPE_WEBHOOK_SECRET=whsec_production_secret_here
```

**Quick setup:**
```bash
# Get the secret and add to .env automatically
echo "STRIPE_WEBHOOK_SECRET_DEV=$(npm run stripe:secret --silent)" >> .env
```

**Note:** 
- In development, the system will use `STRIPE_WEBHOOK_SECRET_DEV` if set, otherwise falls back to `STRIPE_WEBHOOK_SECRET`
- If no webhook secret is configured in development, signature verification is skipped with a warning (for quick testing)
- In production/staging, signature verification is **required** and will fail if the secret is missing or invalid

**Option B: Using ngrok (Alternative):**
```bash
# Install ngrok: https://ngrok.com/download
ngrok http 3000

# Copy the ngrok URL (e.g., https://abc123.ngrok.io)
# Add webhook endpoint in Stripe Dashboard:
# https://dashboard.stripe.com/test/webhooks
# Endpoint URL: https://abc123.ngrok.io/api/webhooks/stripe
# Get webhook secret from dashboard and add to .env
```

8. Start the server:
```bash
npm run dev
```

Your server will be running at `http://localhost:3000`

## Database Schema

### merchants
- `id` (UUID, PK)
- `email` (STRING, UNIQUE)
- `password_hash` (STRING)
- `name` (STRING)
- `stripe_customer_id` (STRING, UNIQUE, NULLABLE)
- `created_at`, `updated_at`

### subscription_plans
- `id` (UUID, PK)
- `stripe_price_id` (STRING, UNIQUE)
- `stripe_product_id` (STRING, NULLABLE)
- `name` (STRING)
- `description` (TEXT, NULLABLE)
- `amount` (DECIMAL)
- `currency` (STRING)
- `interval` (ENUM: month, year, week, day)
- `interval_count` (INTEGER)
- `is_active` (BOOLEAN)
- `created_at`, `updated_at`

### subscriptions
- `id` (UUID, PK)
- `merchant_id` (UUID, FK -> merchants.id)
- `stripe_subscription_id` (STRING, UNIQUE)
- `stripe_customer_id` (STRING)
- `status` (ENUM: active, past_due, canceled, unpaid, trialing, incomplete)
- `current_period_start` (DATE)
- `current_period_end` (DATE)
- `cancel_at_period_end` (BOOLEAN)
- `created_at`, `updated_at`

### orders
- `id` (UUID, PK)
- `merchant_id` (UUID, FK -> merchants.id)
- `amount` (DECIMAL)
- `currency` (STRING)
- `status` (ENUM: pending, paid, payment_failed)
- `stripe_invoice_id` (STRING, NULLABLE)
- `created_at`, `updated_at`

### stripe_events
- `id` (UUID, PK)
- `stripe_event_id` (STRING, UNIQUE)
- `event_type` (STRING)
- `processed` (BOOLEAN)
- `processed_at` (DATE, NULLABLE)
- `event_data` (JSONB)
- `created_at`, `updated_at`

## API Documentation

Interactive API documentation is available at:
- **Swagger UI**: `http://localhost:3000/api-docs`
- **OpenAPI JSON**: `http://localhost:3000/api-docs.json`

## API Endpoints

### Merchants

#### POST /api/merchants/signup
Register a new merchant account (creates merchant).

**Request:**
```json
{
  "email": "merchant@example.com",
  "password": "securepassword",
  "name": "Merchant Name"
}
```

**Response:**
```json
{
  "status": true,
  "message": "Merchant registered successfully",
  "data": {
    "token": "jwt_token",
    "merchant": {
      "id": "uuid",
      "email": "merchant@example.com",
      "name": "Merchant Name"
    }
  }
}
```

#### POST /api/merchants/login
Login with email and password.

**Request:**
```json
{
  "email": "merchant@example.com",
  "password": "securepassword"
}
```

**Response:**
```json
{
  "status": true,
  "message": "Login successful",
  "data": {
    "token": "jwt_token",
    "merchant": {
      "id": "uuid",
      "email": "merchant@example.com",
      "name": "Merchant Name"
    }
  }
}
```

#### GET /api/merchants/profile
Get merchant profile (requires authentication).

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Response:**
```json
{
  "status": true,
  "message": "Profile retrieved successfully",
  "data": {
    "id": "uuid",
    "email": "merchant@example.com",
    "name": "Merchant Name",
    "stripe_customer_id": "cus_1234567890",
    "created_at": "2024-01-01T00:00:00.000Z"
  }
}
```

**Note:** Merchants are created through the signup endpoint. Authentication is part of the merchant module.

### Subscriptions

#### POST /api/merchants/:id/subscriptions
Create a subscription for a merchant. Requires authentication.

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Request Body (Optional):**
```json
{
  "planId": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Response:**
```json
{
  "status": true,
  "message": "Subscription created successfully",
  "data": {
    "subscriptionId": "sub_xxx",
    "status": "incomplete",
    "clientSecret": "seti_xxx" // For 3DS if required
  }
}
```

### Orders

#### POST /api/orders
Create an order. Requires authentication.

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Request:**
```json
{
  "amount": 1000,
  "currency": "usd"
}
```

**Response:**
```json
{
  "status": true,
  "message": "Order created successfully",
  "data": {
    "id": "uuid",
    "merchantId": "uuid",
    "amount": 1000,
    "currency": "usd",
    "status": "pending"
  }
}
```

### Webhooks

#### POST /api/webhooks/stripe
Stripe webhook endpoint. Must be configured in Stripe dashboard.

**Note:** This endpoint expects raw JSON body for signature verification.

## Webhook Event Flow

1. **Webhook Received**: Stripe sends webhook to `/api/webhooks/stripe`
2. **Signature Verification**: 
   - **Development Mode**: 
     - Uses `STRIPE_WEBHOOK_SECRET_DEV` (from Stripe CLI) if configured, enabling proper signature verification
     - Falls back to `STRIPE_WEBHOOK_SECRET` if `STRIPE_WEBHOOK_SECRET_DEV` is not set
     - If no secret is configured, gracefully skips verification with a warning (for quick testing)
     - **Recommended**: Copy the webhook secret from Stripe CLI output to test the actual verification flow
   - **Production/Staging Mode**: 
     - Webhook signature is **strictly verified** using `STRIPE_WEBHOOK_SECRET` from environment variables
     - Missing or invalid signatures will be rejected
     - Webhook secret is **required** - requests without valid signatures are rejected
3. **Event Persistence**: Event is stored in `stripe_events` table with `processed=false`
4. **Job Enqueued**: Event is added to BullMQ queue for async processing
5. **Worker Processing**: BullMQ worker processes the event:
   - Retrieves full event from Stripe API
   - Processes based on event type
   - Updates database state
   - Marks event as processed
6. **Idempotency**: Duplicate events are detected and skipped

### Supported Events

- `invoice.payment_succeeded`: 
  - Updates subscription status to `active`
  - Updates order status to `paid`
  - Sends payment confirmation email to merchant
- `invoice.payment_failed`: 
  - Updates subscription status to `past_due`
  - Updates order status to `payment_failed`
  - Sends payment failure notification email to merchant with update instructions
- `customer.subscription.updated`: Updates subscription metadata (status, periods, etc.)

## Failure Modes Handling

### Webhook Delays

**Problem**: Webhooks may arrive out of order or with delays.

**Solution**: 
- Events are persisted immediately upon receipt
- Processing happens asynchronously via queue
- Events are processed in order within the queue
- If an event arrives late, it's still processed but may update state based on current Stripe state

**Implementation**: BullMQ ensures sequential processing per job, and we retrieve the latest event state from Stripe during processing.

### Out-of-Order Delivery

**Problem**: Stripe may deliver events in non-chronological order.

**Solution**:
- Each webhook processing job retrieves the latest event state from Stripe API
- Database updates are based on current Stripe state, not the event payload alone
- This ensures consistency even if events arrive out of order

**Example**: If `subscription.updated` arrives before `invoice.payment_succeeded`, both will fetch current subscription state from Stripe and update accordingly.

### Duplicate Events

**Problem**: Stripe may send the same event multiple times.

**Solution**:
- Events are stored with unique `stripe_event_id` constraint
- Before processing, we check if event already exists and is processed
- If already processed, we skip processing (idempotent)
- If exists but not processed, we retry processing

**Implementation**: 
```typescript
const existingEvent = await stripeEventRepository.findByStripeEventId(event.id);
if (existingEvent && existingEvent.processed) {
  // Skip - already processed
  return;
}
```

### requires_payment_method Scenarios

**Problem**: Customer's payment method is invalid or removed.

**Solution**:
- SetupIntent is created during subscription creation to handle 3DS
- If payment method requires action, `clientSecret` is returned for frontend 3DS flow
- Subscription remains in `incomplete` status until payment method is confirmed
- Webhook `invoice.payment_failed` is triggered if payment cannot be processed
- System updates subscription status to `past_due` or `unpaid` accordingly

**Handling**:
- Frontend must complete 3DS flow using `clientSecret`
- Once confirmed, Stripe automatically retries payment
- Webhook `invoice.payment_succeeded` updates status to `active`

### Customer Removed Default Payment Method

**Problem**: Customer removes their default payment method between billing cycles.

**Solution**:
- Stripe automatically attempts to charge the default payment method
- If no default method exists, invoice payment fails
- Webhook `invoice.payment_failed` is triggered
- System updates subscription to `past_due` status
- Stripe's dunning management handles retry attempts
- If all retries fail, subscription moves to `unpaid` status

**Monitoring**: Logs include `requires_payment_method` status for visibility.

### Card Expired Between Cycles

**Problem**: Customer's card expires between subscription periods.

**Solution**:
- Stripe attempts to charge the expired card
- Payment fails, triggering `invoice.payment_failed` webhook
- Subscription status updated to `past_due`
- Stripe retries according to dunning settings
- Customer must update payment method via Stripe Customer Portal or API
- Once updated, next billing cycle succeeds

**Recovery**: System automatically updates subscription status when new payment succeeds via webhook.

## Code Quality Features

### Path Aliases
The codebase uses TypeScript path aliases for cleaner imports:
- `@config/*` → `src/config/*`
- `@modules/*` → `src/modules/*`
- `@shared/*` → `src/shared/*`

Example:
```typescript
// Instead of: import logger from '../../shared/utils/logger';
import logger from '@shared/utils/logger';
```

### Validation
- Separate validation files for each module (`*.validation.ts`)
- Joi schema validation with detailed error messages
- Automatic request sanitization

### Error Handling
- Custom error classes (`AppError`, `ValidationError`, `AuthenticationError`, etc.)
- Structured error responses
- Context-aware error logging
- Request ID tracking for error correlation

### Logging
- Structured logging with Winston
- Request ID included in all logs for tracing
- Context-aware logging with relevant metadata
- Separate log files for errors and combined logs

### API Documentation
- Swagger/OpenAPI 3.0 specification
- Interactive API explorer
- Comprehensive endpoint documentation
- Request/response examples

## Logging Examples

All operations are logged with structured format:

```
[WEBHOOK] event=invoice.payment_succeeded invoice=inv_123 merchant=merch_987 action=subscription_activated
[WEBHOOK] event=invoice.payment_failed invoice=inv_456 merchant=merch_987 action=subscription_past_due
[SUBSCRIPTION] action=created merchantId=merch_987 subscriptionId=sub_123 status=incomplete
[ORDER] action=created orderId=ord_123 merchantId=merch_987 amount=1000 currency=usd
[ORDER] action=status_updated orderId=ord_123 oldStatus=pending newStatus=paid stripeInvoiceId=inv_123
[WORKER] job=started jobId=123 eventId=evt_456 eventType=invoice.payment_succeeded
[WORKER] job=completed jobId=123 eventId=evt_456 eventType=invoice.payment_succeeded
```

## Decisions & Assumptions

### Decisions

1. **SetupIntent for Off-Session Billing**: Used to create payment mandates that allow automatic renewals without customer interaction.

2. **Async Webhook Processing**: Webhooks are processed asynchronously via BullMQ to:
   - Prevent timeout issues
   - Allow retry on failures
   - Scale processing independently

3. **Event Idempotency**: Events are stored before processing to ensure idempotency and prevent duplicate processing.

4. **Stripe API Retrieval**: During processing, we retrieve the latest event state from Stripe to handle out-of-order delivery.

5. **Repository Pattern**: Used for data access layer separation and testability.

### Assumptions

1. **Stripe Test Mode**: System is configured for Stripe test mode only (as per requirements).

2. **No Frontend**: No UI is provided - API-only service.

3. **No Additional Auth**: Beyond JWT for merchant authentication, no additional authorization layers.

4. **Single Plan**: System assumes a single subscription plan (configurable via env).

5. **PostgreSQL**: Uses PostgreSQL (SQLite acceptable per requirements, but PostgreSQL chosen for production-like setup).

6. **Redis Required**: BullMQ requires Redis - must be running for webhook processing.

## Failure Modes Handling

See [FAILURE_MODES.md](./FAILURE_MODES.md) for detailed documentation on how the system handles:
- Webhook delays
- Out-of-order delivery
- Duplicate events
- requires_payment_method scenarios
- Customer removed default payment method
- Card expired between cycles

## Known Limitations

1. **No Customer Portal**: Customers cannot self-manage subscriptions - requires Stripe Customer Portal integration.

2. **No Proration Handling**: Subscription changes don't handle proration automatically.

3. **No Refund Processing**: Refunds are not handled - would require additional webhook handlers.

4. **Single Currency**: System assumes USD as default (configurable per order).

5. **No Subscription Cancellation Endpoint**: Cancellation must be done via Stripe directly or additional endpoint needed.

6. **No Retry Logic for Failed Webhooks**: Relies on BullMQ retry mechanism - no custom retry logic.

7. **No Webhook Replay**: Cannot replay processed webhooks - would require additional endpoint.

## Development Workflow

### Running the Application

You'll need **3 terminal windows**:

**Terminal 1: Start the server**
```bash
npm run dev
```

**Terminal 2: Forward Stripe webhooks**
```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

**Terminal 3: Run commands (migrations, testing, etc.)**
```bash
# Run migrations
npm run db:migrate

# Seed subscription plans
npm run db:seed

# Test webhook events
stripe trigger invoice.payment_succeeded
```

### Testing Webhooks Locally

**1. Start webhook forwarding:**
```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

**2. Trigger test events:**
```bash
# Test payment success
stripe trigger invoice.payment_succeeded

# Test payment failure
stripe trigger invoice.payment_failed

# Test subscription update
stripe trigger customer.subscription.updated

# Test invoice creation
stripe trigger invoice.created
```

**3. Monitor logs:**
Watch your server logs to see webhook processing:
```
[WEBHOOK] event=persisted eventId=evt_123 eventType=invoice.payment_succeeded
[WORKER] job=started jobId=456 eventId=evt_123
[WEBHOOK] event=invoice.payment_succeeded invoiceId=inv_789
[ORDER] action=updated_by_invoice orderId=ord_456 status=paid
```

### Test Subscription Flow

1. **Sign up a merchant:**
   ```bash
   POST /api/merchants/signup
   {
     "email": "merchant@example.com",
     "password": "securepassword123",
     "name": "Test Merchant"
   }
   ```

2. **Login:**
   ```bash
   POST /api/merchants/login
   {
     "email": "merchant@example.com",
     "password": "securepassword123"
   }
   ```
   Save the `token` from the response.

3. **Create subscription:**
   ```bash
   POST /api/merchants/:id/subscriptions
   Headers: Authorization: Bearer <token>
   Body: { "planId": "optional-plan-id" }
   ```
   If `clientSecret` is returned, complete 3DS authentication.

4. **Monitor webhooks:**
   Watch Terminal 2 (Stripe CLI) for webhook events and Terminal 1 (server) for processing logs.

### Test Order Flow

1. **Create order:**
   ```bash
   POST /api/orders
   Headers: Authorization: Bearer <token>
   Body: {
     "amount": 1000,
     "currency": "usd"
   }
   ```
   Order starts with status `pending`.

2. **Simulate payment:**
   ```bash
   # Trigger invoice payment success
   stripe trigger invoice.payment_succeeded
   ```

3. **Verify order update:**
   Check that order status changed from `pending` to `paid` via webhook processing.

## Stripe CLI Commands

The following npm scripts are available for convenience (requires Stripe CLI installed):

```bash
# Get webhook signing secret (for .env file)
npm run stripe:secret

# Forward webhooks to local server
npm run stripe:listen

# Trigger test webhook events
npm run stripe:trigger:payment_succeeded
npm run stripe:trigger:payment_failed
npm run stripe:trigger:subscription_updated
npm run stripe:trigger:invoice_created
```

**Quick setup:**
```bash
# Get webhook secret and add to .env automatically
echo "STRIPE_WEBHOOK_SECRET_DEV=$(npm run stripe:secret --silent)" >> .env
```

**Note:** These scripts require Stripe CLI to be installed and authenticated. If you prefer, you can run the Stripe CLI commands directly.

## Production Considerations

1. **Environment Variables**: Use secure secret management (AWS Secrets Manager, etc.)
2. **Database Backups**: Implement regular backups
3. **Monitoring**: Add APM (DataDog, New Relic, etc.)
4. **Rate Limiting**: Add rate limiting middleware
5. **HTTPS**: Ensure all endpoints use HTTPS
6. **Webhook Security**: Verify webhook signatures (already implemented)
7. **Error Alerting**: Set up error alerting (Sentry, etc.)
8. **Scaling**: Consider horizontal scaling for workers

## License

MIT
