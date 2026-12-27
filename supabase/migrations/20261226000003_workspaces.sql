-- 003_workspaces.sql
-- Table 03: workspaces

CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 400),
  logo_path text NULL,
  workspace_type text NOT NULL CHECK (workspace_type IN ('personal', 'team')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  deleted_at timestamptz NULL
);

-- Enforce at most one active personal workspace per user
CREATE UNIQUE INDEX IF NOT EXISTS uq_workspaces_single_personal
  ON public.workspaces (created_by)
  WHERE workspace_type = 'personal' AND status = 'active' AND deleted_at IS NULL;

CREATE TRIGGER trg_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
