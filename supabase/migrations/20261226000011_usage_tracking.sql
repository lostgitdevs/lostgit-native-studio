-- 011_usage_tracking.sql
-- Table 16: workspace_usage maintained solely via trusted database triggers & reconciliation RPC

CREATE TABLE IF NOT EXISTS public.workspace_usage (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_count integer NOT NULL DEFAULT 0 CHECK (project_count >= 0),
  storage_bytes bigint NOT NULL DEFAULT 0 CHECK (storage_bytes >= 0),
  active_member_count integer NOT NULL DEFAULT 0 CHECK (active_member_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.workspace_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION app.reconcile_workspace_usage(p_workspace_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_projects integer;
  v_members integer;
  v_bytes bigint;
BEGIN
  IF p_workspace_id IS NULL THEN
    RETURN;
  END IF;

  SELECT count(*) INTO v_projects
  FROM public.projects
  WHERE workspace_id = p_workspace_id AND status <> 'trashed' AND deleted_at IS NULL;

  SELECT count(*) INTO v_members
  FROM public.workspace_members
  WHERE workspace_id = p_workspace_id AND status = 'active';

  SELECT COALESCE(sum(pa.size_bytes), 0) INTO v_bytes
  FROM public.project_assets pa
  JOIN public.projects p ON p.id = pa.project_id
  WHERE p.workspace_id = p_workspace_id
    AND pa.status = 'ready'
    AND pa.deleted_at IS NULL;

  INSERT INTO public.workspace_usage (workspace_id, project_count, storage_bytes, active_member_count, updated_at)
  VALUES (p_workspace_id, v_projects, v_bytes, v_members, timezone('utc', now()))
  ON CONFLICT (workspace_id) DO UPDATE SET
    project_count = EXCLUDED.project_count,
    storage_bytes = EXCLUDED.storage_bytes,
    active_member_count = EXCLUDED.active_member_count,
    updated_at = EXCLUDED.updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION app.trg_sync_usage_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM app.reconcile_workspace_usage(COALESCE(NEW.workspace_id, OLD.workspace_id));
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_projects_usage
  AFTER INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION app.trg_sync_usage_workspace();

CREATE TRIGGER trg_members_usage
  AFTER INSERT OR UPDATE OR DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION app.trg_sync_usage_workspace();

CREATE OR REPLACE FUNCTION app.trg_assets_usage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ws uuid;
BEGIN
  SELECT workspace_id INTO v_ws FROM public.projects WHERE id = COALESCE(NEW.project_id, OLD.project_id);
  PERFORM app.reconcile_workspace_usage(v_ws);
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_project_assets_usage
  AFTER INSERT OR UPDATE OR DELETE ON public.project_assets
  FOR EACH ROW EXECUTE FUNCTION app.trg_assets_usage();
