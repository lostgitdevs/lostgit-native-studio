-- 008_project_versions.sql
-- Table 09: project_versions (immutable snapshots for manual & recovery versions)

CREATE TABLE IF NOT EXISTS public.project_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  revision bigint NOT NULL CHECK (revision >= 1),
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  snapshot jsonb NOT NULL,
  version_type text NOT NULL CHECK (version_type IN ('manual', 'automatic', 'pre_restore', 'pre_import', 'milestone')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_version_snapshot_object CHECK (jsonb_typeof(snapshot) = 'object')
);

ALTER TABLE public.project_versions ENABLE ROW LEVEL SECURITY;
