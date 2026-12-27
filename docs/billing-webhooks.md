# Payment Webhooks & Idempotency (Phase 10)

- Routes: `/api/billing/webhooks/razorpay` & `/api/billing/webhooks/stripe`
- Verifies raw-body cryptographic signatures BEFORE parsing or processing events.
- Deduplicates by `(provider, environment, providerEventId)` and payment-level uniqueness so duplicate retries or out-of-order deliveries never grant double credits or duplicate invoices.
