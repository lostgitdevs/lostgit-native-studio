-- 012_sync_idempotency.sql
-- Table 17: project_save_operations (idempotent save deduplication & conflict auditing)

CREATE TABLE IF NOT EXISTS public.project_save_operations (
  operation_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expected_revision bigint NOT NULL CHECK (expected_revision >= 1),
  resulting_revision bigint NOT NULL CHECK (resulting_revision >= 1),
  request_digest text NOT NULL CHECK (char_length(request_digest) >= 16),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (project_id, operation_id)
);

ALTER TABLE public.project_save_operations ENABLE ROW LEVEL SECURITY;
