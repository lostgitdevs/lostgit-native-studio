-- 019_codegen_system.sql
-- Phase 07 Native Source Code Generation settings, history runs, diagnostics, and source export archives

CREATE TABLE IF NOT EXISTS public.project_codegen_settings (
  project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  android_settings jsonb NOT NULL DEFAULT '{"minSdk": 26, "targetSdk": 35, "compileSdk": 35, "edgeToEdge": true}'::jsonb,
  ios_settings jsonb NOT NULL DEFAULT '{"deploymentTarget": "17.0", "supportsIpad": false}'::jsonb,
  application_metadata jsonb NOT NULL DEFAULT '{"versionName": "1.0.0", "buildNumber": 1, "defaultLanguage": "en"}'::jsonb,
  generation_preferences jsonb NOT NULL DEFAULT '{"strictMode": false, "includeTests": true, "includeDocs": true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_project_codegen_settings_updated_at
  BEFORE UPDATE ON public.project_codegen_settings
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.project_codegen_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY codegen_settings_select ON public.project_codegen_settings FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY codegen_settings_write ON public.project_codegen_settings FOR ALL TO authenticated
USING (app.can_edit_project(project_id)) WITH CHECK (app.can_edit_project(project_id));

CREATE TABLE IF NOT EXISTS public.code_generation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  source_revision bigint NOT NULL DEFAULT 1,
  source_schema_version integer NOT NULL DEFAULT 1,
  compiler_version text NOT NULL,
  target_platform text NOT NULL CHECK (target_platform IN ('android', 'ios', 'both')),
  status text NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  generated_file_count integer NOT NULL DEFAULT 0 CHECK (generated_file_count >= 0),
  warning_count integer NOT NULL DEFAULT 0 CHECK (warning_count >= 0),
  error_count integer NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  started_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  completed_at timestamptz NULL
);

ALTER TABLE public.code_generation_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY codegen_runs_select ON public.code_generation_runs FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY codegen_runs_insert ON public.code_generation_runs FOR INSERT TO authenticated
WITH CHECK (requested_by = auth.uid() AND app.can_view_project(project_id));

CREATE TABLE IF NOT EXISTS public.code_generation_diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  generation_run_id uuid NOT NULL REFERENCES public.code_generation_runs(id) ON DELETE CASCADE,
  severity text NOT NULL CHECK (severity IN ('error', 'warning', 'info', 'suggestion')),
  diagnostic_code text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('android', 'ios', 'both')),
  screen_reference text NULL,
  component_reference text NULL,
  message text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.code_generation_diagnostics ENABLE ROW LEVEL SECURITY;

CREATE POLICY codegen_diag_select ON public.code_generation_diagnostics FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.code_generation_runs r
    WHERE r.id = code_generation_diagnostics.generation_run_id
      AND app.can_view_project(r.project_id)
  )
);

CREATE TABLE IF NOT EXISTS public.project_source_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  generation_run_id uuid NULL REFERENCES public.code_generation_runs(id) ON DELETE SET NULL,
  exported_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  platform text NOT NULL CHECK (platform IN ('android', 'ios', 'both')),
  storage_path text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'expired', 'deleted')),
  expires_at timestamptz NOT NULL DEFAULT (timezone('utc', now()) + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.project_source_exports ENABLE ROW LEVEL SECURITY;

CREATE POLICY source_exports_select ON public.project_source_exports FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY source_exports_insert ON public.project_source_exports FOR INSERT TO authenticated
WITH CHECK (exported_by = auth.uid() AND app.can_view_project(project_id));

CREATE INDEX IF NOT EXISTS idx_codegen_runs_project ON public.code_generation_runs (project_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_codegen_diag_run ON public.code_generation_diagnostics (generation_run_id);
CREATE INDEX IF NOT EXISTS idx_source_exports_project ON public.project_source_exports (project_id, created_at DESC);
