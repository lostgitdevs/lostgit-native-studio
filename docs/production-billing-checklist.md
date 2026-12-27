# Production Billing Activation Checklist (Phase 10)

Before enabling `LIVE_PAYMENTS_ENABLED=true` in Phase 12:
1. Verify Razorpay India merchant KYC + UPI AutoPay / card recurring mandates and configure live keys & webhook secret.
2. Verify Stripe live merchant account capabilities and webhook endpoints.
3. Configure verified tax registration metadata, legal entity address, and tax invoice PDF provider templates (kept disabled/receipt-only during test mode).
4. Remove or keep `ALLOW_DEV_ADMIN_BOOTSTRAP` unset in production; bootstrap platform owners via trusted SQL migration/CLI.
5. Configure transactional Resend domain verification for `billing@lostgit.com` & `support@lostgit.com`.
