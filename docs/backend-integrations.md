# Backend Integrations Architecture (Phase 08)

## Dual-Backend Separation
LostGit Native Studio maintains strict isolation between two independent backend layers:
1. **LostGit Studio Platform Backend (Phase 05)**: Manages Studio developer auth, workspaces, project CRUD, version history, AI conversations, and Phase 08 integration metadata (`project_integrations`, `integration_environments`, `integration_schema_snapshots`, `integration_test_runs`, `integration_activity_logs`, `integration_secret_references`).
2. **Customer Application Backend (Phase 08)**: Connects end-user mobile apps built inside Studio to their own **Supabase**, **Firebase**, **REST**, or **GraphQL** backends via isolated clients and runtimes (`src/features/integrations/runtime/applicationDataRuntime.ts`).

## Key Modules
- **Domain & Zod Schema**: `src/features/integrations/types.ts`, `src/features/integrations/schemas.ts`, integrated optionally into `AppSchema` (`src/schemas/appSchema.ts`).
- **Adapters**: `SupabaseCustomerAdapter` (`storageKey: lostgit_customer_app_${id}_${env}`), `FirebaseCustomerAdapter`, `executeRestOperation` (+ `importOpenApiSpec`), `executeGraphQLOperation`.
- **Workspace UI**: `src/components/studio/backend-workspace.tsx` wired into `/studio/[projectId]/integrations` and `/studio/[projectId]/database`.
