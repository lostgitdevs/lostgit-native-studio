-- 006_projects_and_folders.sql
-- Tables 06 (project_folders), 07 (projects), 11 (project_favorites), 12 (recent_projects), 13 (project_templates)

CREATE TABLE IF NOT EXISTS public.project_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  parent_id uuid NULL REFERENCES public.project_folders(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  deleted_at timestamptz NULL,
  CONSTRAINT uq_folder_id_workspace UNIQUE (id, workspace_id)
);

CREATE OR REPLACE FUNCTION app.validate_folder_hierarchy()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_parent_ws uuid;
  v_cur uuid;
  v_steps integer := 0;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.parent_id = NEW.id THEN
    RAISE EXCEPTION 'FOLDER_CYCLE: Folder cannot be its own parent';
  END IF;

  SELECT workspace_id INTO v_parent_ws FROM public.project_folders WHERE id = NEW.parent_id;
  IF v_parent_ws IS NULL OR v_parent_ws <> NEW.workspace_id THEN
    RAISE EXCEPTION 'CROSS_WORKSPACE_FOLDER: Parent folder must belong to the same workspace';
  END IF;

  v_cur := NEW.parent_id;
  WHILE v_cur IS NOT NULL AND v_steps < 64 LOOP
    IF v_cur = NEW.id THEN
      RAISE EXCEPTION 'FOLDER_CYCLE: Circular folder reference detected';
    END IF;
    SELECT parent_id INTO v_cur FROM public.project_folders WHERE id = v_cur;
    v_steps := v_steps + 1;
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_folder_hierarchy
  BEFORE INSERT OR UPDATE ON public.project_folders
  FOR EACH ROW EXECUTE FUNCTION app.validate_folder_hierarchy();

CREATE TRIGGER trg_project_folders_updated_at
  BEFORE UPDATE ON public.project_folders
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.project_folders ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  folder_id uuid NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 100),
  slug text NOT NULL,
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  thumbnail_path text NULL,
  project_type text NOT NULL DEFAULT 'mobile-native',
  supported_platforms text[] NOT NULL DEFAULT ARRAY['android', 'ios']::text[] CHECK (array_length(supported_platforms, 1) >= 1),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'trashed')),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  archived_at timestamptz NULL,
  deleted_at timestamptz NULL,
  CONSTRAINT fk_projects_same_workspace_folder
    FOREIGN KEY (folder_id, workspace_id)
    REFERENCES public.project_folders(id, workspace_id)
    ON DELETE SET NULL
);

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.project_favorites (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (user_id, project_id)
);

ALTER TABLE public.project_favorites ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.recent_projects (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  last_opened_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (user_id, project_id)
);

ALTER TABLE public.recent_projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.project_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'General',
  thumbnail_path text NULL,
  document jsonb NOT NULL,
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  visibility text NOT NULL DEFAULT 'workspace' CHECK (visibility IN ('global', 'workspace', 'personal')),
  created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_project_templates_updated_at
  BEFORE UPDATE ON public.project_templates
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.project_templates ENABLE ROW LEVEL SECURITY;
