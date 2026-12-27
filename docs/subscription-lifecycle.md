# Subscription Lifecycle (Phase 10)

Normalized states (`SubscriptionLifecycleStatus`): `free`, `pending`, `trialing`, `active`, `past_due`, `grace_period`, `paused`, `cancellation_scheduled`, `cancelled`, `expired`, `unpaid`.
- Enforces single active primary subscription per workspace (`uq_workspace_primary_subscription`).
- Downgrades schedule for period end (`scheduleDowngrade`) while keeping all existing projects, team seats, and assets intact.
- Payment failures mark `past_due` with recovery prompts; recovery payments restore entitlements without duplicate grants.
