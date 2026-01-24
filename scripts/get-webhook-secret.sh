#!/bin/bash

echo "🔍 Getting Stripe webhook signing secret..."
echo ""

SECRET=$(stripe listen --print-secret 2>&1 | grep -E '^whsec_' | head -1)

if [ -z "$SECRET" ]; then
  echo "❌ Failed to get webhook secret. Make sure:"
  echo "   1. Stripe CLI is installed: stripe --version"
  echo "   2. You're authenticated: stripe login"
  echo ""
  echo "Alternatively, run 'stripe listen --forward-to localhost:3000/api/webhooks/stripe'"
  echo "and copy the secret from the output."
  exit 1
fi

echo "✅ Webhook signing secret:"
echo ""
echo "$SECRET"
echo ""
echo "📝 Add this to your .env file:"
echo "   STRIPE_WEBHOOK_SECRET_DEV=$SECRET"
echo ""
echo "Or run this command to add it automatically:"
echo "   echo \"STRIPE_WEBHOOK_SECRET_DEV=$SECRET\" >> .env"
