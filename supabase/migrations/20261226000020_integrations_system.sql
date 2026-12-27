-- 020_integrations_system.sql
-- Phase 08 Visual Backend Integration Engine tables, strict RBAC/RLS policies, and secret references.
-- These tables live inside LostGit Studio's platform PostgreSQL to manage *metadata* for
-- customer-connected Supabase, Firebase, REST, and GraphQL backends cleanly without leaking credentials.

CREATE TABLE IF NOT EXISTS public.project_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  provider text NOT NULL CHECK (provider IN ('supabase', 'firebase', 'rest', 'graphql')),
  active_environment text NOT NULL DEFAULT 'development' CHECK (active_environment IN ('development', 'staging', 'production')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('connected', 'error', 'draft')),
  config_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_project_integrations_updated_at
  BEFORE UPDATE ON public.project_integrations
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.project_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY project_integrations_select ON public.project_integrations FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY project_integrations_insert ON public.project_integrations FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid() AND app.can_edit_project(project_id));
CREATE POLICY project_integrations_update ON public.project_integrations FOR UPDATE TO authenticated
USING (app.can_edit_project(project_id)) WITH CHECK (app.can_edit_project(project_id));
CREATE POLICY project_integrations_delete ON public.project_integrations FOR DELETE TO authenticated
USING (app.can_edit_project(project_id));

CREATE TABLE IF NOT EXISTS public.integration_environments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES public.project_integrations(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('development', 'staging', 'production')),
  base_url text NOT NULL,
  public_key text NULL,
  public_headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  cache_policy text NOT NULL DEFAULT 'network-first' CHECK (cache_policy IN ('network-first', 'cache-first', 'network-only')),
  realtime_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (integration_id, environment)
);

CREATE TRIGGER trg_integration_environments_updated_at
  BEFORE UPDATE ON public.integration_environments
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.integration_environments ENABLE ROW LEVEL SECURITY;

CREATE POLICY integration_envs_select ON public.integration_environments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_view_project(pi.project_id)
  )
);
CREATE POLICY integration_envs_write ON public.integration_environments FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_edit_project(pi.project_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_edit_project(pi.project_id)
  )
);

CREATE TABLE IF NOT EXISTS public.integration_schema_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES public.project_integrations(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('development', 'staging', 'production')),
  tables_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  captured_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.integration_schema_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY integration_snapshots_select ON public.integration_schema_snapshots FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_view_project(pi.project_id)
  )
);
CREATE POLICY integration_snapshots_insert ON public.integration_schema_snapshots FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_edit_project(pi.project_id)
  )
);

CREATE TABLE IF NOT EXISTS public.integration_test_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES public.project_integrations(id) ON DELETE CASCADE,
  executed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  environment text NOT NULL,
  operation_kind text NOT NULL CHECK (operation_kind IN ('healthcheck', 'query', 'mutation', 'rest', 'graphql')),
  operation_name text NOT NULL,
  status_code integer NOT NULL,
  success boolean NOT NULL,
  latency_ms integer NOT NULL CHECK (latency_ms >= 0),
  error_code text NULL,
  redacted_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.integration_test_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY integration_test_runs_select ON public.integration_test_runs FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_view_project(pi.project_id)
  )
);
CREATE POLICY integration_test_runs_insert ON public.integration_test_runs FOR INSERT TO authenticated
WITH CHECK (
  executed_by = auth.uid() AND EXISTS (
    SELECT 1 FROM public.project_integrations pi
    WHERE pi.id = integration_id AND app.can_edit_project(pi.project_id)
  )
);

CREATE TABLE IF NOT EXISTS public.integration_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL,
  target_ref text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.integration_activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY integration_logs_select ON public.integration_activity_logs FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY integration_logs_insert ON public.integration_activity_logs FOR INSERT TO authenticated
WITH CHECK (actor_id = auth.uid() AND app.can_edit_project(project_id));

-- Strict secret references table: NEVER selectable by direct browser clients; only admin/edge functions read ciphertexts
CREATE TABLE IF NOT EXISTS public.integration_secret_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES public.project_integrations(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('development', 'staging', 'production')),
  reference_key text NOT NULL UNIQUE,
  masked_hint text NOT NULL DEFAULT '••••••••',
  encrypted_payload text NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.integration_secret_references ENABLE ROW LEVEL SECURITY;

CREATE POLICY integration_secret_refs_owner_only ON public.integration_secret_references FOR ALL TO service_role
USING (true) WITH CHECK (true);
