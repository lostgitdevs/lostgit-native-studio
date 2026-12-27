# LostGit Native Studio — Incident & Rollback Runbook

## Application Rollback (< 5 minutes)
1. Revert Cloudflare Worker / container deployment to the previous immutable release artifact.
2. Verify `/api/health` returns `200 OK` and check error rate drop.

## Billing Emergency Kill Switch
- Immediately set `LIVE_PAYMENTS_ENABLED=false` and `BILLING_MODE=test` in server secrets to halt new checkout charges while preserving webhook auditability.
- Investigate `billing_webhook_events` and `billing_audit_logs` before re-enabling.

## AI Cost / Abuse Spike Mitigation
- Set `AI_PAID_REQUESTS_ENABLED=false` to automatically drop server gateway calls to zero-cost `test-fixture` safe mode without crashing studio pages.

## Database Schema Safety
- All Phases 05–11 migrations (`001..023`) are additive. Do NOT run destructive `DROP TABLE` statements on rollback; revert application code cleanly or apply a forward corrective migration after taking a PostgreSQL snapshot.
