-- 004_workspace_memberships.sql
-- Table 04: workspace_members with single-owner invariant & protection triggers

CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  invited_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_workspace_members_pair UNIQUE (workspace_id, user_id)
);

-- Enforce single active owner per workspace
CREATE UNIQUE INDEX IF NOT EXISTS uq_workspace_single_active_owner
  ON public.workspace_members (workspace_id)
  WHERE role = 'owner' AND status = 'active';

CREATE TRIGGER trg_workspace_members_updated_at
  BEFORE UPDATE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

-- Prevent removing or demoting the final active owner unless workspace is deleted or ownership transferred atomically
CREATE OR REPLACE FUNCTION app.protect_final_workspace_owner()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_ws_status text;
  v_other_owners integer;
BEGIN
  IF (TG_OP = 'DELETE' AND OLD.role = 'owner' AND OLD.status = 'active')
     OR (TG_OP = 'UPDATE' AND OLD.role = 'owner' AND (NEW.role <> 'owner' OR NEW.status <> 'active')) THEN

    -- Allow if workspace is already deleted or cascading workspace removal
    SELECT status INTO v_ws_status FROM public.workspaces WHERE id = OLD.workspace_id;
    IF v_ws_status IS NULL OR v_ws_status = 'deleted' THEN
      RETURN COALESCE(NEW, OLD);
    END IF;

    -- Allow when transfer flag is set inside trusted transfer_workspace_ownership RPC
    IF current_setting('app.allow_owner_transfer', true) = 'true' THEN
      RETURN COALESCE(NEW, OLD);
    END IF;

    SELECT count(*) INTO v_other_owners
    FROM public.workspace_members
    WHERE workspace_id = OLD.workspace_id
      AND role = 'owner'
      AND status = 'active'
      AND id <> OLD.id;

    IF v_other_owners = 0 THEN
      RAISE EXCEPTION 'CANNOT_REMOVE_FINAL_OWNER: Active workspace must retain an owner';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_protect_final_owner
  BEFORE UPDATE OR DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION app.protect_final_workspace_owner();

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
