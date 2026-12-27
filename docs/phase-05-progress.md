# Phase 05 — Supabase Backend, Authentication & Cloud Infrastructure Progress

## Audit Summary (Milestone 5.1)
- **Framework**: Next.js App Router (`next` ^16.1.1, React ^19.2.0, TypeScript 5.8, Tailwind CSS v4, shadcn/ui).
- **Local Persistence**: Dexie v4.4.7 IndexedDB (`src/lib/storage/db.ts`) upgraded safely from v1 (`autosaves`, `assets`) to v2 (adds `syncMeta`, `syncQueue`) alongside Zustand persisted stores.
- **Tooling**: `npx supabase` (`3.8.0`) available; Docker not installed on host, and no remote Supabase credentials configured in `.env.local` yet.

## Milestones
- [x] M5.1: Repository audit and baseline established
- [x] M5.2: Installed `@supabase/supabase-js` (`2.121.0`) & `@supabase/ssr` (`0.12.7`); created `src/lib/supabase/{config,client,server,errors,storage,database.types}.ts` and `.env.example`
- [x] M5.3: Created 16 ordered SQL migrations (`supabase/migrations/20261226000001`–`20261226000016`), `supabase/config.toml`, and `supabase/seed.sql` covering all 17 core tables, triggers, RPCs (`ensure_profile`, `create_workspace_with_owner`, `create_project_atomically`, `save_project_document`, `restore_project_version`, `accept_workspace_invitation`, `transfer_workspace_ownership`)
- [x] M5.4: Created non-exposed `app.*` RLS helper functions, full RLS policies across all 17 tables, private storage buckets/policies (`user-avatars`, `workspace-assets`, `project-assets`, `project-thumbnails`, `project-exports`), 3 Edge Functions (`workspace-invitations`, `account-deletion`, `asset-cleanup`), and `supabase/tests/rls_and_sync_test.sql`
- [x] M5.5: Implemented `AuthProvider`, `useAuth`, `useCurrentUser`, `useProfile`, `RequireAuth`, `GuestOnlyRoute`, OAuth & PKCE `/auth/callback` route handler, auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email` + `/auth/*` redirects), open-redirect guard, and account-switch cache reset
- [x] M5.6: Connected `/onboarding`, `DashboardShell` workspace switcher, `/dashboard/team` RBAC invitations/roles/ownership transfer, and `src/features/workspaces/permissions.ts`
- [x] M5.7–M5.9: Built `LocalProjectRepository`, `CloudProjectRepository`, `HybridProjectRepository`, `ProjectSyncEngine`, `ConflictResolver`, local-to-cloud project migration, and Studio sync status / conflict UI
- [x] M5.10–M5.12: Connected private asset upload lifecycle (`src/features/assets/service.ts`), persistent cloud version history (`src/features/versions/service.ts`, `/studio/[projectId]/history`), cloud notifications & audit logs (`/dashboard/notifications`), usage tracking (`/dashboard/usage`), and `/settings/{profile,security,account,organization}`
- [x] M5.13–M5.14: Added Vitest Phase 05 backend/RBAC/security/sync tests (`src/test/phase05-backend.test.ts`), authored Phase 05 documentation (`docs/supabase-setup.md`, `database-architecture.md`, `permission-matrix.md`, `cloud-synchronization.md`, `storage-architecture.md`, `phase-06-handoff.md`), and verified lint, typecheck, tests, and Next.js build.

## External Configuration Needed for Live Cloud Execution
1. Install Docker Desktop (to run local `npx supabase start` / `npx supabase db reset` / `npx supabase test db`) OR link an isolated Supabase Cloud project.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Configure Google & GitHub OAuth credentials, callback URLs (`http://localhost:3000/auth/callback`, `https://builder.lostgit.com/auth/callback`), and optional `RESEND_API_KEY` Edge Function secret.
