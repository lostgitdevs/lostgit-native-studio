# Phase 06 Handoff Contract (AI Application Agents)

Phase 06 AI generation & orchestration builds on these confirmed Phase 05 interfaces:
- **Authentication & Identity**: `AuthProvider` (`useAuth`, `useCurrentUser`, `useProfile`) paired with server-side `createSupabaseServerClient()` and `ensure_profile()` RPC.
- **Authorization Boundary**: All AI mutations applied to projects must verify `app.can_edit_project(project_id)` (`owner | admin | editor`), and workspace AI usage tracking should extend `workspace_usage` + `activity_logs` via trusted backend operations.
- **Atomic Document Commits**: Generated or modified screens/components must pass Zod validation (`validateAppSchema`) and commit through `HybridProjectRepository.saveProjectDocument()` / `save_project_document()` RPC so optimistic revision locks and version history stay consistent.
- **Future Readiness**: `workspaces`, `projects`, `project_documents`, and Edge Function helpers (`supabase/functions/_shared/*`) are ready for Phase 06 server-side LLM gateways without exposing secrets to `NEXT_PUBLIC_*`.
