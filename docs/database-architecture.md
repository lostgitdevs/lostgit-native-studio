# Database Architecture — LostGit Native Studio

## Ownership Hierarchy
`auth.users` -> `profiles` & `user_preferences` -> `workspace_members` -> `workspaces` (`personal` unique per user, `team`) -> `project_folders` & `projects` -> `project_documents` (JSONB + monotonic `revision`) -> `project_versions` (immutable snapshots) & `project_assets` & `project_save_operations`

## Tables (Migrations `20261226000001`–`20261226000016`)
1. `profiles` — 1:1 with `auth.users`, provisioned idempotently via `public.ensure_profile()`.
2. `user_preferences` — Personal theme, device, motion, and last active workspace.
3. `workspaces` — Personal and team workspaces with partial unique index enforcing max 1 active personal workspace per creator.
4. `workspace_members` — `owner | admin | editor | viewer` roles, `active | suspended` statuses, protected by `app.protect_final_workspace_owner()` trigger.
5. `workspace_invitations` — SHA-256 `token_hash` digests (never raw tokens), expiry, revocation, and unique pending email constraint.
6. `project_folders` — Self-referencing folders guarded against cycles and cross-workspace moves.
7. `projects` — Lightweight metadata (`status`: `active | archived | trashed`, `supported_platforms`) with composite FK `(folder_id, workspace_id)`.
8. `project_documents` — Single authoritative Phase 04 `AppSchema` JSONB payload per project (`revision` >= 1, `schema_version` = 1, max 8 MB). Direct client `UPDATE` disabled; mutations pass through `public.save_project_document`.
9. `project_versions` — Immutable snapshots (`manual | automatic | pre_restore | pre_import | milestone`).
10. `project_assets` — Private object storage metadata with `pending | ready | failed | deleted` lifecycle.
11. `project_favorites` — User-scoped starred projects.
12. `recent_projects` — User-scoped recently opened projects.
13. `project_templates` — Global built-in, workspace-private, and personal templates.
14. `notifications` — User notifications scoped by `user_id = auth.uid()`.
15. `activity_logs` — Append-only workspace & project audit trail populated by trusted triggers/RPCs.
16. `workspace_usage` — Trusted project count, active seat count, and storage byte tracking reconciled by DB triggers.
17. `project_save_operations` — Idempotency table keyed by `(project_id, operation_id)` preventing duplicate revisions on retry.
