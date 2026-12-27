-- 007_project_documents.sql
-- Table 08: project_documents (authoritative current AppSchema JSONB + monotonic revision)

CREATE TABLE IF NOT EXISTS public.project_documents (
  project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  document jsonb NOT NULL,
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version = 1),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_document_is_object CHECK (jsonb_typeof(document) = 'object'),
  CONSTRAINT chk_document_has_screens CHECK (jsonb_typeof(document -> 'screens') = 'array'),
  CONSTRAINT chk_document_max_size CHECK (pg_column_size(document) <= 8388608)
);

CREATE TRIGGER trg_project_documents_updated_at
  BEFORE UPDATE ON public.project_documents
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.project_documents ENABLE ROW LEVEL SECURITY;
