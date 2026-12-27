# Refund & Dispute Management (Phase 10)

- Only authorized `PLATFORM_OWNER`, `SUPER_ADMIN`, and `BILLING_ADMIN` roles can initiate refunds via `issueRefund` / `/api/admin/billing`.
- Supports full and partial refunds bounded by `amountMinor - refundedMinor`, idempotent `operationId`, compensating referral reversals, and immutable `billing_audit_logs` records without deleting original payment rows.
