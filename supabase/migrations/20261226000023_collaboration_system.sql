-- 023_collaboration_system.sql
-- Phase 11 Real-Time Multiplayer Collaboration Infrastructure (17 logical entities + strict RLS & epoch isolation)

-- 1. Collaborative Document State & Epochs
CREATE TABLE IF NOT EXISTS public.collaboration_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  branch_id uuid NULL,
  document_epoch integer NOT NULL DEFAULT 1 CHECK (document_epoch >= 1),
  schema_version integer NOT NULL DEFAULT 1,
  latest_sequence bigint NOT NULL DEFAULT 0 CHECK (latest_sequence >= 0),
  latest_snapshot_reference text NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'archived')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (project_id, document_epoch)
);

-- 2. Durable Incremental CRDT Updates
CREATE TABLE IF NOT EXISTS public.collaboration_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.collaboration_documents(id) ON DELETE CASCADE,
  document_epoch integer NOT NULL,
  sequence_number bigint NOT NULL CHECK (sequence_number >= 1),
  operation_id text NOT NULL,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  session_id text NOT NULL,
  update_data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (document_id, document_epoch, operation_id),
  UNIQUE (document_id, document_epoch, sequence_number)
);

-- 3. Compacted Binary Recovery Snapshots
CREATE TABLE IF NOT EXISTS public.collaboration_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.collaboration_documents(id) ON DELETE CASCADE,
  document_epoch integer NOT NULL,
  sequence_number bigint NOT NULL,
  snapshot_reference text NOT NULL,
  materialized_revision bigint NOT NULL DEFAULT 1,
  schema_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Active & Historical Presence Sessions
CREATE TABLE IF NOT EXISTS public.collaboration_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.collaboration_documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  connection_reference text NOT NULL,
  status text NOT NULL CHECK (status IN ('online', 'idle', 'away', 'presenting', 'disconnected', 'revoked')),
  connected_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  disconnected_at timestamptz NULL,
  last_seen_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Granular Project-Level Permissions (Owner/Admin/Editor/Commenter/Viewer/Guest)
CREATE TABLE IF NOT EXISTS public.project_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'commenter', 'viewer', 'guest')),
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  expires_at timestamptz NULL,
  revoked_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (project_id, user_id)
);

-- 6. Expiring Project Share Links (token_digest stored only)
CREATE TABLE IF NOT EXISTS public.project_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  access_type text NOT NULL CHECK (access_type IN ('commenter', 'viewer', 'guest')),
  token_digest text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Component Edit Locks (with Lease Expiry)
CREATE TABLE IF NOT EXISTS public.component_locks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  document_epoch integer NOT NULL DEFAULT 1,
  target_type text NOT NULL CHECK (target_type IN ('component', 'screen', 'workflow')),
  target_id text NOT NULL,
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text NOT NULL,
  lease_reference text NOT NULL,
  lock_type text NOT NULL CHECK (lock_type IN ('soft', 'hard')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (project_id, target_type, target_id, lock_type)
);

-- 8. Comment Threads, Replies, Mentions & Reactions
CREATE TABLE IF NOT EXISTS public.comment_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  branch_id uuid NULL,
  target_type text NOT NULL,
  target_reference text NOT NULL,
  anchor jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assigned_to uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.project_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.comment_threads(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  deleted_at timestamptz NULL
);

CREATE TABLE IF NOT EXISTS public.comment_mentions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.project_comments(id) ON DELETE CASCADE,
  mentioned_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.comment_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.project_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (comment_id, user_id, reaction)
);

-- 9. Real-Time Project Chat Messages
CREATE TABLE IF NOT EXISTS public.project_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  parent_message_id uuid NULL REFERENCES public.project_chat_messages(id) ON DELETE SET NULL,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  deleted_at timestamptz NULL
);

-- 10. Collaborative Design Reviews & Decisions
CREATE TABLE IF NOT EXISTS public.project_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  branch_id uuid NULL,
  revision bigint NOT NULL,
  review_type text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'in_review', 'changes_requested', 'approved', 'cancelled', 'superseded')),
  due_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.project_review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.project_reviews(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  revision bigint NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'changes_requested', 'rejected')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 11. Design Branches, Merge Requests & Collaboration Activity
CREATE TABLE IF NOT EXISTS public.project_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  parent_branch_id uuid NULL REFERENCES public.project_branches(id) ON DELETE SET NULL,
  base_revision bigint NOT NULL DEFAULT 1,
  document_reference text NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'merged', 'archived')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (project_id, name)
);

CREATE TABLE IF NOT EXISTS public.project_merge_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  source_branch_id uuid NOT NULL REFERENCES public.project_branches(id) ON DELETE CASCADE,
  target_branch_id uuid NOT NULL REFERENCES public.project_branches(id) ON DELETE CASCADE,
  base_revision bigint NOT NULL,
  source_revision bigint NOT NULL,
  target_revision bigint NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'conflict_review', 'approved', 'merged', 'closed')),
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  merged_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.collaboration_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  activity_type text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Enable RLS across all 17 Phase 11 tables
ALTER TABLE public.collaboration_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.component_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_review_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_merge_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_activity ENABLE ROW LEVEL SECURITY;

-- Strict Project-Scoped RLS Policies
CREATE POLICY collab_docs_select ON public.collaboration_documents FOR SELECT TO authenticated USING (app.can_view_project(project_id));
CREATE POLICY collab_updates_select ON public.collaboration_updates FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.collaboration_documents cd WHERE cd.id = document_id AND app.can_view_project(cd.project_id)));
CREATE POLICY collab_snapshots_select ON public.collaboration_snapshots FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.collaboration_documents cd WHERE cd.id = document_id AND app.can_view_project(cd.project_id)));
CREATE POLICY collab_sessions_select ON public.collaboration_sessions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.collaboration_documents cd WHERE cd.id = document_id AND app.can_view_project(cd.project_id)));
CREATE POLICY project_perms_select ON public.project_permissions FOR SELECT TO authenticated USING (app.can_view_project(project_id));
CREATE POLICY project_shares_select ON public.project_share_links FOR SELECT TO authenticated USING (app.can_edit_project(project_id));
CREATE POLICY component_locks_rw ON public.component_locks FOR ALL TO authenticated USING (app.can_view_project(project_id)) WITH CHECK (app.can_edit_project(project_id));
CREATE POLICY comment_threads_rw ON public.comment_threads FOR ALL TO authenticated USING (app.can_view_project(project_id)) WITH CHECK (app.can_view_project(project_id));
CREATE POLICY project_comments_rw ON public.project_comments FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.comment_threads ct WHERE ct.id = thread_id AND app.can_view_project(ct.project_id)));
CREATE POLICY comment_mentions_read ON public.comment_mentions FOR SELECT TO authenticated USING (mentioned_user_id = auth.uid());
CREATE POLICY comment_reactions_rw ON public.comment_reactions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY chat_messages_rw ON public.project_chat_messages FOR ALL TO authenticated USING (app.can_view_project(project_id)) WITH CHECK (app.can_view_project(project_id));
CREATE POLICY reviews_rw ON public.project_reviews FOR ALL TO authenticated USING (app.can_view_project(project_id)) WITH CHECK (app.can_edit_project(project_id));
CREATE POLICY review_decisions_rw ON public.project_review_decisions FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.project_reviews pr WHERE pr.id = review_id AND app.can_view_project(pr.project_id)));
CREATE POLICY branches_rw ON public.project_branches FOR ALL TO authenticated USING (app.can_view_project(project_id)) WITH CHECK (app.can_edit_project(project_id));
CREATE POLICY merges_rw ON public.project_merge_requests FOR ALL TO authenticated USING (app.can_view_project(project_id)) WITH CHECK (app.can_edit_project(project_id));
CREATE POLICY collab_activity_select ON public.collaboration_activity FOR SELECT TO authenticated USING (app.can_view_project(project_id));
