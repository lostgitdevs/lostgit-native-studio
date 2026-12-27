# Razorpay Test Integration (Phase 10)

- Adapter: `RazorpayBillingProvider` (`src/features/billing/providers/billingProvider.ts`)
- Verifies `X-Razorpay-Signature` with HMAC-SHA256 (`timingSafeEqual`) over the raw request body.
- Supports INR/USD order/subscription checkouts in test mode and captures `payment.captured` webhooks without granting duplicate benefits when webhooks retry.
