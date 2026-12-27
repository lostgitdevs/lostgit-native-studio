# Payment Provider Setup (Phase 10)

Configure test-mode variables inside `.env.local` (never commit secrets or switch `LIVE_PAYMENTS_ENABLED=true` until legal/merchant verification is complete):
- `BILLING_MODE=test`, `LIVE_PAYMENTS_ENABLED=false`
- **Razorpay**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` -> Webhook URL `/api/billing/webhooks/razorpay` (or Edge Function `/functions/v1/billing-webhook-razorpay`)
- **Stripe**: `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` -> Webhook URL `/api/billing/webhooks/stripe` (or Edge Function `/functions/v1/billing-webhook-stripe`)
