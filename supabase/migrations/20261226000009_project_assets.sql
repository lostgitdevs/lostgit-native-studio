-- 009_project_assets.sql
-- Table 10: project_assets

CREATE TABLE IF NOT EXISTS public.project_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  original_filename text NOT NULL CHECK (char_length(original_filename) BETWEEN 1 AND 255),
  storage_bucket text NOT NULL CHECK (storage_bucket IN ('project-assets', 'project-thumbnails', 'project-exports')),
  storage_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0 AND size_bytes <= 52428800),
  width integer NOT NULL DEFAULT 0 CHECK (width >= 0),
  height integer NOT NULL DEFAULT 0 CHECK (height >= 0),
  asset_type text NOT NULL DEFAULT 'Image' CHECK (asset_type IN ('Image', 'Vector', 'Icon', 'Font', 'File')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'failed', 'deleted')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  deleted_at timestamptz NULL
);

CREATE TRIGGER trg_project_assets_updated_at
  BEFORE UPDATE ON public.project_assets
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.project_assets ENABLE ROW LEVEL SECURITY;
