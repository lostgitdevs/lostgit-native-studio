-- 005_workspace_invitations.sql
-- Table 05: workspace_invitations (stores cryptographic SHA-256 token digests only)

CREATE TABLE IF NOT EXISTS public.workspace_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invited_email text NOT NULL CHECK (position('@' IN invited_email) > 1),
  role text NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
  token_hash text NOT NULL UNIQUE CHECK (char_length(token_hash) = 64),
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  expires_at timestamptz NOT NULL,
  accepted_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz NULL,
  revoked_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Prevent duplicate active pending invitations per email inside a workspace
CREATE UNIQUE INDEX IF NOT EXISTS uq_workspace_pending_invite_email
  ON public.workspace_invitations (workspace_id, lower(invited_email))
  WHERE status = 'pending';

ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;
