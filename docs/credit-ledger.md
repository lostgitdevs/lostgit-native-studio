# Atomic Credit Ledger System (Phase 10)

- Engine: `AtomicCreditWallet` (`src/features/billing/engine/creditWallet.ts`) & PostgreSQL RPC `app.reserve_workspace_credits`.
- Integer-only accounting across `ai`, `android_build`, `ios_build`, and `promotional` balances.
- Flow: `grant` -> `reserve` -> `settlement` (consumes actual usage & `release` returns unused reserved credits cleanly) -> expiry-first grant consumption.
- Concurrent overspending and duplicate `operationId` replays are rejected transactionally.
