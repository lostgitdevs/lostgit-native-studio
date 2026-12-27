# Stripe Test Integration (Phase 10)

- Adapter: `StripeBillingProvider` (`src/features/billing/providers/billingProvider.ts`)
- Verifies `Stripe-Signature` (`t=...,v1=...`) with 300s timestamp replay guard and `timingSafeEqual` over `${timestamp}.${rawBody}`.
- Supports international USD/INR Checkout Sessions, subscriptions, one-time top-ups, and refunds in test mode.
