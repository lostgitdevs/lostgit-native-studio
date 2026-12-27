-- 016_indexes_and_constraints.sql
-- Query-pattern indexes avoiding duplicate unique/PK indexes

CREATE INDEX IF NOT EXISTS idx_workspace_members_user_status
  ON public.workspace_members (user_id, status);

CREATE INDEX IF NOT EXISTS idx_workspace_invitations_ws_status
  ON public.workspace_invitations (workspace_id, status);

CREATE INDEX IF NOT EXISTS idx_projects_workspace_updated
  ON public.projects (workspace_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_projects_folder
  ON public.projects (folder_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_project_versions_project_created
  ON public.project_versions (project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_project_assets_project_status
  ON public.project_assets (project_id, status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_project_favorites_user
  ON public.project_favorites (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recent_projects_user_opened
  ON public.recent_projects (user_id, last_opened_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, read_at, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_ws_created
  ON public.activity_logs (workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_project_created
  ON public.activity_logs (project_id, created_at DESC);
