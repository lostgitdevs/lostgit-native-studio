-- 017_ai_system.sql
-- Phase 06 AI Application Development Agent tables (9 additive tables)

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'workspace')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'deleted')),
  preferred_model text NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  archived_at timestamptz NULL,
  deleted_at timestamptz NULL
);

CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'tool_summary')),
  content text NOT NULL DEFAULT '',
  content_type text NOT NULL DEFAULT 'text' CHECK (content_type IN ('text', 'plan', 'proposal', 'review', 'error')),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('streaming', 'completed', 'cancelled', 'failed')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_ai_messages_updated_at
  BEFORE UPDATE ON public.ai_messages
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_generation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  provider text NOT NULL,
  model text NOT NULL,
  generation_type text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'preparing', 'generating', 'validating', 'awaiting_review', 'completed', 'cancelled', 'failed')),
  base_revision bigint NOT NULL DEFAULT 1,
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  estimated_cost numeric(12, 6) NOT NULL DEFAULT 0,
  actual_cost numeric(12, 6) NULL,
  error_code text NULL,
  started_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  completed_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  CONSTRAINT uq_ai_run_operation UNIQUE (project_id, operation_id)
);

ALTER TABLE public.ai_generation_runs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  generation_run_id uuid NOT NULL REFERENCES public.ai_generation_runs(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  schema_version integer NOT NULL DEFAULT 1,
  base_revision bigint NOT NULL DEFAULT 1,
  base_local_revision text NOT NULL DEFAULT '',
  proposal jsonb NOT NULL,
  summary text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'partially_accepted', 'rejected', 'stale', 'failed')),
  applied_revision bigint NULL,
  applied_at timestamptz NULL,
  rejected_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.ai_proposals ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NULL REFERENCES public.ai_conversations(id) ON DELETE SET NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_bucket text NOT NULL DEFAULT 'ai-attachments',
  storage_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0 AND size_bytes <= 15728640),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  expires_at timestamptz NOT NULL DEFAULT (timezone('utc', now()) + interval '14 days'),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.ai_attachments ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_project_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  memory_type text NOT NULL CHECK (memory_type IN ('design_style', 'palette', 'typography', 'android_pref', 'ios_pref', 'architecture', 'requirement')),
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 500),
  approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_ai_project_memory_updated_at
  BEFORE UPDATE ON public.ai_project_memory
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.ai_project_memory ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  generation_run_id uuid NULL REFERENCES public.ai_generation_runs(id) ON DELETE SET NULL,
  provider text NOT NULL,
  model text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cached_tokens integer NOT NULL DEFAULT 0 CHECK (cached_tokens >= 0),
  image_units integer NOT NULL DEFAULT 0 CHECK (image_units >= 0),
  estimated_cost numeric(12, 6) NOT NULL DEFAULT 0,
  actual_cost numeric(12, 6) NULL,
  currency text NOT NULL DEFAULT 'USD',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_workspace_settings (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ai_enabled boolean NOT NULL DEFAULT true,
  approved_providers text[] NOT NULL DEFAULT ARRAY['openai', 'anthropic', 'gemini']::text[],
  approved_models text[] NOT NULL DEFAULT ARRAY['gpt-4.1', 'gpt-4.1-mini', 'claude-sonnet-4-5', 'gemini-2.5-pro', 'gemini-2.5-flash']::text[],
  default_generation_mode text NOT NULL DEFAULT 'auto' CHECK (default_generation_mode IN ('auto', 'fast', 'balanced', 'advanced')),
  monthly_budget numeric(10, 2) NOT NULL DEFAULT 25.00 CHECK (monthly_budget >= 0),
  concurrency_limit integer NOT NULL DEFAULT 2 CHECK (concurrency_limit BETWEEN 1 AND 10),
  attachment_limit integer NOT NULL DEFAULT 4 CHECK (attachment_limit BETWEEN 1 AND 10),
  data_retention_preferences jsonb NOT NULL DEFAULT '{"retainConversationsDays": 90, "allowTraining": false}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_ai_workspace_settings_updated_at
  BEFORE UPDATE ON public.ai_workspace_settings
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.ai_workspace_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ai_usage_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  generation_run_id uuid NOT NULL UNIQUE REFERENCES public.ai_generation_runs(id) ON DELETE CASCADE,
  reserved_amount numeric(12, 6) NOT NULL CHECK (reserved_amount >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'settled', 'released', 'expired')),
  expires_at timestamptz NOT NULL DEFAULT (timezone('utc', now()) + interval '10 minutes'),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  settled_at timestamptz NULL
);

ALTER TABLE public.ai_usage_reservations ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_ai_conversations_project ON public.ai_conversations (project_id, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ai_runs_workspace ON public.ai_generation_runs (workspace_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_proposals_project ON public.ai_proposals (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_workspace_created ON public.ai_usage_events (workspace_id, created_at DESC);
