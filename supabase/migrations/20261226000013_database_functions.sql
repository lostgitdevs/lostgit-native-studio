-- 013_database_functions.sql
-- Permission helpers (in non-exposed `app` schema) + transactional provisioning, atomic cloud save, versioning & invites

CREATE OR REPLACE FUNCTION app.is_workspace_member(p_workspace_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.workspaces w ON w.id = wm.workspace_id
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = p_user_id
      AND wm.status = 'active'
      AND w.status = 'active'
      AND w.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION app.has_workspace_role(
  p_workspace_id uuid,
  p_roles text[],
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.workspaces w ON w.id = wm.workspace_id
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = p_user_id
      AND wm.status = 'active'
      AND wm.role = ANY(p_roles)
      AND w.status = 'active'
      AND w.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION app.is_workspace_owner(p_workspace_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT app.has_workspace_role(p_workspace_id, ARRAY['owner']::text[], p_user_id);
$$;

CREATE OR REPLACE FUNCTION app.can_manage_workspace(p_workspace_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT app.has_workspace_role(p_workspace_id, ARRAY['owner', 'admin']::text[], p_user_id);
$$;

CREATE OR REPLACE FUNCTION app.can_view_project(p_project_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.projects p
    WHERE p.id = p_project_id
      AND p.deleted_at IS NULL
      AND app.is_workspace_member(p.workspace_id, p_user_id)
  );
$$;

CREATE OR REPLACE FUNCTION app.can_edit_project(p_project_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.projects p
    WHERE p.id = p_project_id
      AND p.deleted_at IS NULL
      AND p.status = 'active'
      AND app.has_workspace_role(p.workspace_id, ARRAY['owner', 'admin', 'editor']::text[], p_user_id)
  );
$$;

CREATE OR REPLACE FUNCTION app.can_manage_assets(p_project_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT app.can_edit_project(p_project_id, p_user_id);
$$;

-- Idempotent profile + preferences + personal workspace provisioning
CREATE OR REPLACE FUNCTION public.ensure_profile()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_username text;
  v_profile public.profiles;
  v_ws_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication required to provision profile';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_uid;
  IF NOT FOUND THEN
    SELECT email, COALESCE(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', '')
    INTO v_email, v_name
    FROM auth.users
    WHERE id = v_uid;

    v_name := COALESCE(NULLIF(trim(v_name), ''), split_part(COALESCE(v_email, 'studio'), '@', 1));
    v_username := regexp_replace(lower(split_part(COALESCE(v_email, 'user'), '@', 1)), '[^a-z0-9_]+', '', 'g');
    IF char_length(v_username) < 2 THEN
      v_username := 'user';
    END IF;
    v_username := left(v_username, 36) || '_' || substr(replace(v_uid::text, '-', ''), 1, 8);

    INSERT INTO public.profiles (id, user_id, username, full_name, display_name)
    VALUES (v_uid, v_uid, v_username, v_name, v_name)
    ON CONFLICT (user_id) DO NOTHING
    RETURNING * INTO v_profile;

    IF v_profile IS NULL THEN
      SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_uid;
    END IF;
  END IF;

  INSERT INTO public.user_preferences (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO v_ws_id
  FROM public.workspaces
  WHERE created_by = v_uid AND workspace_type = 'personal' AND status = 'active' AND deleted_at IS NULL
  LIMIT 1;

  IF v_ws_id IS NULL THEN
    v_ws_id := gen_random_uuid();
    INSERT INTO public.workspaces (id, name, slug, description, workspace_type, created_by)
    VALUES (
      v_ws_id,
      COALESCE(NULLIF(v_profile.display_name, ''), 'Personal') || '''s Studio',
      'personal-' || replace(v_uid::text, '-', ''),
      'Personal native app workspace',
      'personal',
      v_uid
    )
    ON CONFLICT DO NOTHING;

    SELECT id INTO v_ws_id
    FROM public.workspaces
    WHERE created_by = v_uid AND workspace_type = 'personal' AND status = 'active' AND deleted_at IS NULL
    LIMIT 1;

    IF v_ws_id IS NOT NULL THEN
      INSERT INTO public.workspace_members (workspace_id, user_id, role, status, invited_by)
      VALUES (v_ws_id, v_uid, 'owner', 'active', v_uid)
      ON CONFLICT (workspace_id, user_id) DO NOTHING;

      PERFORM app.reconcile_workspace_usage(v_ws_id);
    END IF;
  END IF;

  UPDATE public.user_preferences
  SET last_workspace_id = COALESCE(last_workspace_id, v_ws_id)
  WHERE user_id = v_uid;

  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_profile() TO authenticated;

-- Create a team workspace and enroll creator as owner atomically
CREATE OR REPLACE FUNCTION public.create_workspace_with_owner(
  p_name text,
  p_workspace_type text DEFAULT 'team',
  p_description text DEFAULT ''
)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_slug text;
  v_ws public.workspaces;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF p_workspace_type NOT IN ('personal', 'team') THEN
    RAISE EXCEPTION 'INVALID_WORKSPACE_TYPE';
  END IF;

  IF p_workspace_type = 'personal' THEN
    SELECT * INTO v_ws
    FROM public.workspaces
    WHERE created_by = v_uid AND workspace_type = 'personal' AND status = 'active' AND deleted_at IS NULL
    LIMIT 1;
    IF FOUND THEN
      RETURN v_ws;
    END IF;
  END IF;

  v_slug := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(BOTH '-' FROM v_slug);
  IF v_slug = '' THEN
    v_slug := 'workspace';
  END IF;
  v_slug := left(v_slug, 48) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  INSERT INTO public.workspaces (name, slug, description, workspace_type, created_by)
  VALUES (trim(p_name), v_slug, COALESCE(p_description, ''), p_workspace_type, v_uid)
  RETURNING * INTO v_ws;

  INSERT INTO public.workspace_members (workspace_id, user_id, role, status, invited_by)
  VALUES (v_ws.id, v_uid, 'owner', 'active', v_uid);

  INSERT INTO public.activity_logs (workspace_id, actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_ws.id, v_uid, 'workspace.created', 'workspace', v_ws.id, jsonb_build_object('name', v_ws.name, 'type', p_workspace_type));

  PERFORM app.reconcile_workspace_usage(v_ws.id);
  RETURN v_ws;
END;
$$;

REVOKE ALL ON FUNCTION public.create_workspace_with_owner(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_workspace_with_owner(text, text, text) TO authenticated;

-- Atomic project + initial document creation
CREATE OR REPLACE FUNCTION public.create_project_atomically(
  p_workspace_id uuid,
  p_name text,
  p_description text,
  p_supported_platforms text[],
  p_document jsonb,
  p_schema_version integer DEFAULT 1,
  p_settings jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE(project_id uuid, revision bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_pid uuid := gen_random_uuid();
  v_slug text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF NOT app.has_workspace_role(p_workspace_id, ARRAY['owner', 'admin', 'editor']::text[], v_uid) THEN
    RAISE EXCEPTION 'WORKSPACE_ACCESS_DENIED';
  END IF;

  v_slug := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := COALESCE(NULLIF(trim(BOTH '-' FROM v_slug), ''), 'project') || '-' || substr(replace(v_pid::text, '-', ''), 1, 6);

  INSERT INTO public.projects (id, workspace_id, name, slug, description, created_by, updated_by, supported_platforms, settings)
  VALUES (v_pid, p_workspace_id, trim(p_name), v_slug, COALESCE(p_description, ''), v_uid, v_uid, p_supported_platforms, COALESCE(p_settings, '{}'::jsonb));

  INSERT INTO public.project_documents (project_id, document, schema_version, revision, updated_by)
  VALUES (v_pid, p_document, p_schema_version, 1, v_uid);

  INSERT INTO public.project_versions (project_id, revision, schema_version, title, description, snapshot, version_type, created_by)
  VALUES (v_pid, 1, p_schema_version, 'Initial cloud schema', 'Created on project initialization', p_document, 'milestone', v_uid);

  INSERT INTO public.activity_logs (workspace_id, project_id, actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (p_workspace_id, v_pid, v_uid, 'project.created', 'project', v_pid, jsonb_build_object('name', trim(p_name)));

  RETURN QUERY SELECT v_pid, 1::bigint;
END;
$$;

REVOKE ALL ON FUNCTION public.create_project_atomically(uuid, text, text, text[], jsonb, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_project_atomically(uuid, text, text, text[], jsonb, integer, jsonb) TO authenticated;

-- Atomic optimistic-locking + idempotent cloud save engine
CREATE OR REPLACE FUNCTION public.save_project_document(
  p_project_id uuid,
  p_expected_revision bigint,
  p_operation_id uuid,
  p_document jsonb,
  p_schema_version integer,
  p_request_digest text DEFAULT ''
)
RETURNS TABLE(status text, code text, revision bigint, already_applied boolean, updated_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_proj public.projects;
  v_doc public.project_documents;
  v_prev_op public.project_save_operations;
  v_new_rev bigint;
  v_now timestamptz := timezone('utc', now());
  v_digest text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT 'error', 'AUTH_REQUIRED', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  SELECT * INTO v_proj FROM public.projects WHERE id = p_project_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'error', 'PROJECT_NOT_FOUND', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  IF NOT app.has_workspace_role(v_proj.workspace_id, ARRAY['owner', 'admin', 'editor']::text[], v_uid) THEN
    RETURN QUERY SELECT 'error', 'PROJECT_ACCESS_DENIED', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  IF v_proj.status <> 'active' THEN
    RETURN QUERY SELECT 'error', 'PROJECT_ACCESS_DENIED', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  IF p_schema_version <> 1 THEN
    RETURN QUERY SELECT 'error', 'SCHEMA_UNSUPPORTED', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  IF p_document IS NULL OR jsonb_typeof(p_document) <> 'object' OR jsonb_typeof(p_document -> 'screens') <> 'array' THEN
    RETURN QUERY SELECT 'error', 'DOCUMENT_INVALID', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  IF pg_column_size(p_document) > 8388608 THEN
    RETURN QUERY SELECT 'error', 'STORAGE_QUOTA_EXCEEDED', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  v_digest := COALESCE(NULLIF(trim(p_request_digest), ''), encode(digest(p_document::text, 'sha256'), 'hex'));

  SELECT * INTO v_doc FROM public.project_documents WHERE project_id = p_project_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'error', 'PROJECT_NOT_FOUND', NULL::bigint, false, NULL::timestamptz;
    RETURN;
  END IF;

  -- Idempotency check
  SELECT * INTO v_prev_op
  FROM public.project_save_operations
  WHERE project_id = p_project_id AND operation_id = p_operation_id;

  IF FOUND THEN
    IF v_prev_op.request_digest <> v_digest OR v_prev_op.actor_user_id <> v_uid THEN
      RETURN QUERY SELECT 'error', 'OPERATION_ALREADY_APPLIED', v_doc.revision, false, v_doc.updated_at;
      RETURN;
    END IF;
    RETURN QUERY SELECT 'ok', 'OPERATION_ALREADY_APPLIED', v_prev_op.resulting_revision, true, v_doc.updated_at;
    RETURN;
  END IF;

  IF v_doc.revision <> p_expected_revision THEN
    RETURN QUERY SELECT 'conflict', 'REVISION_CONFLICT', v_doc.revision, false, v_doc.updated_at;
    RETURN;
  END IF;

  v_new_rev := v_doc.revision + 1;

  UPDATE public.project_documents
  SET document = p_document,
      schema_version = p_schema_version,
      revision = v_new_rev,
      updated_by = v_uid,
      updated_at = v_now
  WHERE project_id = p_project_id;

  UPDATE public.projects
  SET updated_by = v_uid, updated_at = v_now
  WHERE id = p_project_id;

  INSERT INTO public.project_save_operations (operation_id, project_id, actor_user_id, expected_revision, resulting_revision, request_digest)
  VALUES (p_operation_id, p_project_id, v_uid, p_expected_revision, v_new_rev, v_digest);

  RETURN QUERY SELECT 'ok', 'SAVED', v_new_rev, false, v_now;
END;
$$;

REVOKE ALL ON FUNCTION public.save_project_document(uuid, bigint, uuid, jsonb, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_project_document(uuid, bigint, uuid, jsonb, integer, text) TO authenticated;

-- Transactional version restoration creating pre-restore safety snapshot and bumping revision monotonically
CREATE OR REPLACE FUNCTION public.restore_project_version(
  p_project_id uuid,
  p_version_id uuid,
  p_expected_revision bigint
)
RETURNS TABLE(status text, code text, new_revision bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_proj public.projects;
  v_doc public.project_documents;
  v_ver public.project_versions;
  v_next_rev bigint;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT 'error', 'AUTH_REQUIRED', NULL::bigint;
    RETURN;
  END IF;

  SELECT * INTO v_proj FROM public.projects WHERE id = p_project_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT app.can_edit_project(p_project_id, v_uid) THEN
    RETURN QUERY SELECT 'error', 'PROJECT_ACCESS_DENIED', NULL::bigint;
    RETURN;
  END IF;

  SELECT * INTO v_doc FROM public.project_documents WHERE project_id = p_project_id FOR UPDATE;
  SELECT * INTO v_ver FROM public.project_versions WHERE id = p_version_id AND project_id = p_project_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'error', 'PROJECT_NOT_FOUND', NULL::bigint;
    RETURN;
  END IF;

  IF v_doc.revision <> p_expected_revision THEN
    RETURN QUERY SELECT 'conflict', 'REVISION_CONFLICT', v_doc.revision;
    RETURN;
  END IF;

  -- Preserve pre-restore snapshot
  INSERT INTO public.project_versions (project_id, revision, schema_version, title, description, snapshot, version_type, created_by)
  VALUES (p_project_id, v_doc.revision, v_doc.schema_version, 'Before restoring "' || v_ver.title || '"', 'Automatic pre-restore snapshot', v_doc.document, 'pre_restore', v_uid);

  v_next_rev := v_doc.revision + 1;

  UPDATE public.project_documents
  SET document = v_ver.snapshot,
      schema_version = v_ver.schema_version,
      revision = v_next_rev,
      updated_by = v_uid
  WHERE project_id = p_project_id;

  INSERT INTO public.activity_logs (workspace_id, project_id, actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_proj.workspace_id, p_project_id, v_uid, 'version.restored', 'project_version', p_version_id, jsonb_build_object('restoredRevision', v_ver.revision, 'newRevision', v_next_rev));

  RETURN QUERY SELECT 'ok', 'RESTORED', v_next_rev;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_project_version(uuid, uuid, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_project_version(uuid, uuid, bigint) TO authenticated;

-- Atomic single-use workspace invitation redemption verified against auth user email
CREATE OR REPLACE FUNCTION public.accept_workspace_invitation(p_token_hash text)
RETURNS TABLE(status text, code text, workspace_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_email_verified boolean;
  v_inv public.workspace_invitations;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT 'error', 'AUTH_REQUIRED', NULL::uuid;
    RETURN;
  END IF;

  SELECT email, (email_confirmed_at IS NOT NULL) INTO v_email, v_email_verified
  FROM auth.users WHERE id = v_uid;

  IF NOT COALESCE(v_email_verified, false) THEN
    RETURN QUERY SELECT 'error', 'EMAIL_NOT_VERIFIED', NULL::uuid;
    RETURN;
  END IF;

  SELECT * INTO v_inv
  FROM public.workspace_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'error', 'INVITATION_INVALID', NULL::uuid;
    RETURN;
  END IF;

  IF v_inv.status = 'revoked' THEN
    RETURN QUERY SELECT 'error', 'INVITATION_REVOKED', NULL::uuid;
    RETURN;
  END IF;

  IF v_inv.status <> 'pending' OR v_inv.expires_at < timezone('utc', now()) THEN
    UPDATE public.workspace_invitations SET status = 'expired' WHERE id = v_inv.id AND status = 'pending';
    RETURN QUERY SELECT 'error', 'INVITATION_EXPIRED', NULL::uuid;
    RETURN;
  END IF;

  IF lower(v_inv.invited_email) <> lower(COALESCE(v_email, '')) THEN
    RETURN QUERY SELECT 'error', 'WORKSPACE_ACCESS_DENIED', NULL::uuid;
    RETURN;
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role, status, invited_by)
  VALUES (v_inv.workspace_id, v_uid, v_inv.role, 'active', v_inv.invited_by)
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = 'active';

  UPDATE public.workspace_invitations
  SET status = 'accepted', accepted_by = v_uid, accepted_at = timezone('utc', now())
  WHERE id = v_inv.id;

  INSERT INTO public.activity_logs (workspace_id, actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_inv.workspace_id, v_uid, 'member.joined', 'workspace_invitation', v_inv.id, jsonb_build_object('role', v_inv.role));

  INSERT INTO public.notifications (user_id, workspace_id, type, title, message)
  VALUES (v_inv.invited_by, v_inv.workspace_id, 'invitation_accepted', 'Invitation accepted', v_email || ' joined the workspace as ' || v_inv.role || '.');

  RETURN QUERY SELECT 'ok', 'ACCEPTED', v_inv.workspace_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_workspace_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_workspace_invitation(text) TO authenticated;

-- Atomic ownership transfer
CREATE OR REPLACE FUNCTION public.transfer_workspace_ownership(
  p_workspace_id uuid,
  p_new_owner_user_id uuid
)
RETURNS TABLE(status text, code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ws public.workspaces;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT 'error', 'AUTH_REQUIRED';
    RETURN;
  END IF;

  SELECT * INTO v_ws FROM public.workspaces WHERE id = p_workspace_id AND status = 'active' AND deleted_at IS NULL;
  IF NOT FOUND OR v_ws.workspace_type = 'personal' OR NOT app.is_workspace_owner(p_workspace_id, v_uid) THEN
    RETURN QUERY SELECT 'error', 'WORKSPACE_ACCESS_DENIED';
    RETURN;
  END IF;

  IF NOT app.is_workspace_member(p_workspace_id, p_new_owner_user_id) THEN
    RETURN QUERY SELECT 'error', 'WORKSPACE_ACCESS_DENIED';
    RETURN;
  END IF;

  PERFORM set_config('app.allow_owner_transfer', 'true', true);

  UPDATE public.workspace_members SET role = 'admin' WHERE workspace_id = p_workspace_id AND user_id = v_uid;
  UPDATE public.workspace_members SET role = 'owner' WHERE workspace_id = p_workspace_id AND user_id = p_new_owner_user_id;

  INSERT INTO public.activity_logs (workspace_id, actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (p_workspace_id, v_uid, 'workspace.ownership_transferred', 'workspace', p_workspace_id, jsonb_build_object('newOwnerUserId', p_new_owner_user_id));

  RETURN QUERY SELECT 'ok', 'TRANSFERRED';
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_workspace_ownership(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_workspace_ownership(uuid, uuid) TO authenticated;
