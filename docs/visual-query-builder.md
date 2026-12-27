# Visual Query Builder & Schema Designer (Phase 08)

## Visual Schema Designer
Developers inspect or author customer tables (`CustomerTableSchema`) with typed columns (`uuid`, `text`, `number`, `boolean`, `timestamp`, `jsonb`), foreign keys (`referencesTable`, `referencesColumn`), and RLS readiness flags without writing DDL manually.

## Visual Query Builder
`QueryDefinition` models structured data access across:
- Selected columns
- Structured filter clauses (`eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, `ilike`, `in`, `is_null`) bound to `static`, `variable`, `auth`, or `input` sources
- Optional filters (skipped cleanly when input variables such as `searchQuery` are empty)
- Sorting (`orderBy`), pagination (`limit`, `offset`), cache policy (`network-first`, `cache-first`, `network-only`), and realtime subscription targets

Executed natively by `SupabaseCustomerAdapter` / `FirebaseCustomerAdapter` and in memory via `applyQueryInMemory` during sandbox/fixture previews.
