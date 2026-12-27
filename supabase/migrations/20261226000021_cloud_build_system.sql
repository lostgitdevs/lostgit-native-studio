-- 021_cloud_build_system.sql
-- Phase 09 Cloud Compilation & Native Application Build Infrastructure
-- Adds 11 tables, atomic SKIP LOCKED job claiming RPC, strict workspace RBAC/RLS, and private artifact buckets.

-- 1. Signing Profiles (stores ONLY opaque KMS/vault references; never private keys or plaintext passwords)
CREATE TABLE IF NOT EXISTS public.signing_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  signing_type text NOT NULL CHECK (signing_type IN ('debug_managed', 'release_keystore', 'play_upload', 'apple_development', 'apple_distribution')),
  credential_reference text NOT NULL,
  key_alias text NULL,
  apple_team_id text NULL,
  certificate_fingerprint text NULL,
  provisioning_profile_name text NULL,
  expires_at timestamptz NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'incomplete')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_signing_profiles_updated_at
  BEFORE UPDATE ON public.signing_profiles
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.signing_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY signing_profiles_select ON public.signing_profiles FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY signing_profiles_manage ON public.signing_profiles FOR ALL TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']))
WITH CHECK (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

-- 2. Build Configurations
CREATE TABLE IF NOT EXISTS public.build_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  build_mode text NOT NULL CHECK (build_mode IN ('debug', 'release')),
  artifact_type text NOT NULL CHECK (artifact_type IN ('apk', 'aab', 'ios-simulator', 'xcarchive', 'ipa', 'source-zip')),
  environment_reference text NOT NULL DEFAULT 'development',
  compiler_options jsonb NOT NULL DEFAULT '{}'::jsonb,
  signing_profile_id uuid NULL REFERENCES public.signing_profiles(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_build_configurations_updated_at
  BEFORE UPDATE ON public.build_configurations
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.build_configurations ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_configs_select ON public.build_configurations FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY build_configs_write ON public.build_configurations FOR ALL TO authenticated
USING (app.can_edit_project(project_id)) WITH CHECK (app.can_edit_project(project_id));

-- 3. Build Jobs (authoritative lifecycle owned by backend / service_role)
CREATE TABLE IF NOT EXISTS public.build_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  operation_id text NOT NULL,
  configuration_id uuid NULL REFERENCES public.build_configurations(id) ON DELETE SET NULL,
  source_revision bigint NOT NULL CHECK (source_revision >= 1),
  source_snapshot_reference text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  artifact_type text NOT NULL CHECK (artifact_type IN ('apk', 'aab', 'ios-simulator', 'xcarchive', 'ipa', 'source-zip')),
  build_mode text NOT NULL CHECK (build_mode IN ('debug', 'release')),
  version_name text NOT NULL,
  build_number integer NOT NULL CHECK (build_number >= 1),
  status text NOT NULL CHECK (status IN (
    'draft', 'validating', 'queued', 'assigned', 'preparing', 'compiling',
    'testing', 'signing', 'packaging', 'verifying', 'uploading',
    'succeeded', 'failed', 'cancellation_requested', 'cancelled', 'timed_out', 'infrastructure_failed'
  )),
  priority integer NOT NULL DEFAULT 10,
  compiler_version text NOT NULL,
  toolchain_version text NOT NULL,
  error_code text NULL,
  queued_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  started_at timestamptz NULL,
  completed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (project_id, operation_id)
);

CREATE INDEX IF NOT EXISTS idx_build_jobs_queue ON public.build_jobs (platform, status, priority DESC, queued_at ASC);
CREATE INDEX IF NOT EXISTS idx_build_jobs_project ON public.build_jobs (project_id, created_at DESC);

CREATE TRIGGER trg_build_jobs_updated_at
  BEFORE UPDATE ON public.build_jobs
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.build_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_jobs_select ON public.build_jobs FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
-- Ordinary clients can insert initial validating/queued requests for editable projects,
-- OR request cancellation; workers/service_role advance compilation and succeeded states.
CREATE POLICY build_jobs_insert_editor ON public.build_jobs FOR INSERT TO authenticated
WITH CHECK (
  requested_by = auth.uid()
  AND app.can_edit_project(project_id)
  AND status IN ('draft', 'validating', 'queued')
);
CREATE POLICY build_jobs_cancel_editor ON public.build_jobs FOR UPDATE TO authenticated
USING (app.can_edit_project(project_id))
WITH CHECK (app.can_edit_project(project_id) AND status IN ('cancellation_requested', 'cancelled'));

-- 4. Build Workers (administration restricted to service_role; status visible carefully via API)
CREATE TABLE IF NOT EXISTS public.build_workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_type text NOT NULL CHECK (worker_type IN ('android-linux', 'android-docker', 'ios-macos', 'queue-simulator')),
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  supported_toolchains jsonb NOT NULL DEFAULT '[]'::jsonb,
  capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'busy', 'offline')),
  maximum_concurrency integer NOT NULL DEFAULT 1 CHECK (maximum_concurrency >= 1),
  last_heartbeat_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.build_workers ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_workers_service_only ON public.build_workers FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- 5. Build Attempts
CREATE TABLE IF NOT EXISTS public.build_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_job_id uuid NOT NULL REFERENCES public.build_jobs(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL CHECK (attempt_number >= 1),
  worker_id uuid NULL REFERENCES public.build_workers(id) ON DELETE SET NULL,
  lease_reference text NULL,
  lease_expires_at timestamptz NULL,
  heartbeat_at timestamptz NULL,
  status text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  completed_at timestamptz NULL,
  failure_category text NULL,
  error_code text NULL,
  UNIQUE (build_job_id, attempt_number)
);

ALTER TABLE public.build_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_attempts_select ON public.build_attempts FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.build_jobs bj WHERE bj.id = build_job_id AND app.can_view_project(bj.project_id)));

-- 6. Build Events (sanitized live logs)
CREATE TABLE IF NOT EXISTS public.build_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_job_id uuid NOT NULL REFERENCES public.build_jobs(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL REFERENCES public.build_attempts(id) ON DELETE CASCADE,
  sequence_number integer NOT NULL CHECK (sequence_number >= 1),
  stage text NOT NULL,
  event_type text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('info', 'warning', 'error', 'success')),
  sanitized_message text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_build_events_seq ON public.build_events (build_job_id, sequence_number ASC);
ALTER TABLE public.build_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_events_select ON public.build_events FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.build_jobs bj WHERE bj.id = build_job_id AND app.can_view_project(bj.project_id)));

-- 7. Build Artifacts
CREATE TABLE IF NOT EXISTS public.build_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_job_id uuid NOT NULL REFERENCES public.build_jobs(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL REFERENCES public.build_attempts(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  artifact_type text NOT NULL,
  storage_provider text NOT NULL CHECK (storage_provider IN ('local-dev', 'supabase-storage', 'cloudflare-r2')),
  storage_path text NOT NULL,
  filename text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  integrity_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  signing_status text NOT NULL CHECK (signing_status IN ('unsigned', 'debug_signed', 'release_signed', 'verified_source_archive')),
  verification_status text NOT NULL CHECK (verification_status IN ('verified', 'failed', 'pending')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.build_artifacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_artifacts_select ON public.build_artifacts FOR SELECT TO authenticated
USING (app.can_view_project(project_id));

-- 8. Application Versions
CREATE TABLE IF NOT EXISTS public.application_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  version_name text NOT NULL,
  build_number integer NOT NULL CHECK (build_number >= 1),
  release_notes text NOT NULL DEFAULT '',
  source_revision bigint NOT NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (project_id, platform, build_number)
);

ALTER TABLE public.application_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_versions_select ON public.application_versions FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY app_versions_insert ON public.application_versions FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid() AND app.can_edit_project(project_id));

-- 9. Build Usage Events (Phase 10 accounting foundation)
CREATE TABLE IF NOT EXISTS public.build_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  build_job_id uuid NOT NULL REFERENCES public.build_jobs(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL REFERENCES public.build_attempts(id) ON DELETE CASCADE,
  worker_type text NOT NULL,
  execution_duration_seconds integer NOT NULL CHECK (execution_duration_seconds >= 0),
  artifact_bytes bigint NOT NULL DEFAULT 0 CHECK (artifact_bytes >= 0),
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (attempt_id)
);

ALTER TABLE public.build_usage_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_usage_select ON public.build_usage_events FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor', 'viewer']));

-- 10. Build Diagnostics
CREATE TABLE IF NOT EXISTS public.build_diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_job_id uuid NOT NULL REFERENCES public.build_jobs(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL REFERENCES public.build_attempts(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  severity text NOT NULL CHECK (severity IN ('error', 'warning')),
  category text NOT NULL,
  diagnostic_code text NOT NULL,
  file_path text NULL,
  line_number integer NULL,
  column_number integer NULL,
  component_reference text NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.build_diagnostics ENABLE ROW LEVEL SECURITY;
CREATE POLICY build_diagnostics_select ON public.build_diagnostics FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.build_jobs bj WHERE bj.id = build_job_id AND app.can_view_project(bj.project_id)));

-- 11. Artifact Share Links (token_digest stored — never plaintext tokens)
CREATE TABLE IF NOT EXISTS public.artifact_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artifact_id uuid NOT NULL REFERENCES public.build_artifacts(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  token_digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  download_limit integer NOT NULL DEFAULT 25 CHECK (download_limit >= 1),
  download_count integer NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.artifact_share_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY artifact_shares_select ON public.artifact_share_links FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.build_artifacts ba WHERE ba.id = artifact_id AND app.can_view_project(ba.project_id)));
CREATE POLICY artifact_shares_insert ON public.artifact_share_links FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid() AND EXISTS (
    SELECT 1 FROM public.build_artifacts ba WHERE ba.id = artifact_id AND app.can_edit_project(ba.project_id)
  )
);

-- Atomic Queue Claim Function using FOR UPDATE SKIP LOCKED (executed by worker/orchestrator service_role)
CREATE OR REPLACE FUNCTION app.claim_next_build_job(
  p_worker_id uuid,
  p_platform text,
  p_lease_seconds integer DEFAULT 300
)
RETURNS TABLE (
  job_id uuid,
  attempt_id uuid,
  lease_token text,
  source_snapshot_reference text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_job public.build_jobs%ROWTYPE;
  v_attempt_id uuid;
  v_lease text := encode(gen_random_bytes(24), 'hex');
  v_next_attempt integer;
BEGIN
  SELECT * INTO v_job
  FROM public.build_jobs
  WHERE platform = p_platform
    AND status = 'queued'
  ORDER BY priority DESC, queued_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_next_attempt
  FROM public.build_attempts
  WHERE build_job_id = v_job.id;

  UPDATE public.build_jobs
  SET status = 'assigned', started_at = COALESCE(started_at, timezone('utc', now()))
  WHERE id = v_job.id;

  INSERT INTO public.build_attempts (
    build_job_id, attempt_number, worker_id, lease_reference, lease_expires_at, heartbeat_at, status
  )
  VALUES (
    v_job.id, v_next_attempt, p_worker_id, v_lease,
    timezone('utc', now()) + make_interval(secs => p_lease_seconds),
    timezone('utc', now()), 'assigned'
  )
  RETURNING id INTO v_attempt_id;

  RETURN QUERY SELECT v_job.id, v_attempt_id, v_lease, v_job.source_snapshot_reference;
END;
$$;

REVOKE ALL ON FUNCTION app.claim_next_build_job(uuid, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.claim_next_build_job(uuid, text, integer) TO service_role;

-- Private Storage Buckets for Phase 09 Build Inputs, Artifacts, and Logs
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('build-inputs', 'build-inputs', false),
  ('build-artifacts', 'build-artifacts', false),
  ('build-logs', 'build-logs', false)
ON CONFLICT (id) DO NOTHING;
