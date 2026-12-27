# Phase 11 Handoff — Real-Time Collaborative Editing

## Ready Entitlement & Workspace Foundations
- `PlanEntitlementConfig` already includes `team.max_members`, `collaboration.enabled`, `collaboration.max_editors`, and `collaboration.version_history_days` across all 5 plans (`free`: 1 editor / 7 days, `starter`: 1 editor / 30 days, `pro`: 5 editors / 90 days, `business`: 20 editors / 365 days, `enterprise`: 200 editors / 730 days).
- Seat checks should query `checkResourceLimit(workspaceId, "team.max_members", activeCount)` without automatically billing seat add-ons until an approved per-seat billing policy is configured.
- Keep all payment gateways in test mode (`BILLING_MODE=test`) during Phase 11 multiplayer development.
