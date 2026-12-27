# Billing Architecture (Phase 10)

- **Catalog & Pricing** (`src/features/billing/catalog/pricingCatalog.ts`): Versioned `SubscriptionPlanDefinition` records (`free`, `starter`, `pro`, `business`, `enterprise`) with integer minor units (`paise` for INR, `cents` for USD).
- **Commercial Engine** (`src/features/billing/engine/commercialEngine.ts`): Server-side checkout resolution, webhook state transitions, downgrade data preservation, refunds, referrals, reconciliation, and audit logging.
- **Database Schema** (`supabase/migrations/20261226000022_commercial_billing_system.sql`): 25 commercial billing & admin entities plus row-locked atomic credit reservation (`app.reserve_workspace_credits`).
