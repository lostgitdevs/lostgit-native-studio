-- 014_row_level_security.sql
-- Comprehensive Row Level Security policies across all 17 exposed tables

-- 1. profiles
CREATE POLICY profiles_select_member ON public.profiles FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.workspace_members wm_me
    JOIN public.workspace_members wm_other ON wm_me.workspace_id = wm_other.workspace_id
    WHERE wm_me.user_id = auth.uid()
      AND wm_me.status = 'active'
      AND wm_other.user_id = profiles.user_id
  )
);
CREATE POLICY profiles_insert_self ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND id = auth.uid());
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 2. user_preferences
CREATE POLICY prefs_all_self ON public.user_preferences FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 3. workspaces
CREATE POLICY workspaces_select_member ON public.workspaces FOR SELECT TO authenticated
USING (app.is_workspace_member(id));
CREATE POLICY workspaces_insert_owner ON public.workspaces FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid());
CREATE POLICY workspaces_update_admin ON public.workspaces FOR UPDATE TO authenticated
USING (app.can_manage_workspace(id)) WITH CHECK (app.can_manage_workspace(id));
CREATE POLICY workspaces_delete_owner ON public.workspaces FOR DELETE TO authenticated
USING (app.is_workspace_owner(id) AND workspace_type = 'team');

-- 4. workspace_members (blocks self-promotion; admin can only manage editor/viewer)
CREATE POLICY members_select_member ON public.workspace_members FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));
CREATE POLICY members_insert_admin ON public.workspace_members FOR INSERT TO authenticated
WITH CHECK (
  app.can_manage_workspace(workspace_id)
  AND role IN ('editor', 'viewer')
);
CREATE POLICY members_update_permitted ON public.workspace_members FOR UPDATE TO authenticated
USING (
  (app.is_workspace_owner(workspace_id) AND role <> 'owner')
  OR (app.can_manage_workspace(workspace_id) AND role IN ('editor', 'viewer'))
)
WITH CHECK (
  role <> 'owner'
  AND (
    app.is_workspace_owner(workspace_id)
    OR (app.can_manage_workspace(workspace_id) AND role IN ('editor', 'viewer'))
  )
);
CREATE POLICY members_delete_permitted ON public.workspace_members FOR DELETE TO authenticated
USING (
  (user_id = auth.uid() AND role <> 'owner')
  OR (app.is_workspace_owner(workspace_id) AND role <> 'owner')
  OR (app.can_manage_workspace(workspace_id) AND role IN ('editor', 'viewer'))
);

-- 5. workspace_invitations
CREATE POLICY invites_select_admin ON public.workspace_invitations FOR SELECT TO authenticated
USING (app.can_manage_workspace(workspace_id));
CREATE POLICY invites_insert_admin ON public.workspace_invitations FOR INSERT TO authenticated
WITH CHECK (
  app.can_manage_workspace(workspace_id)
  AND invited_by = auth.uid()
  AND (app.is_workspace_owner(workspace_id) OR role IN ('editor', 'viewer'))
);
CREATE POLICY invites_update_admin ON public.workspace_invitations FOR UPDATE TO authenticated
USING (app.can_manage_workspace(workspace_id))
WITH CHECK (app.can_manage_workspace(workspace_id));

-- 6. project_folders
CREATE POLICY folders_select_member ON public.project_folders FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));
CREATE POLICY folders_write_editor ON public.project_folders FOR INSERT TO authenticated
WITH CHECK (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]));
CREATE POLICY folders_update_editor ON public.project_folders FOR UPDATE TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]))
WITH CHECK (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]));
CREATE POLICY folders_delete_admin ON public.project_folders FOR DELETE TO authenticated
USING (app.can_manage_workspace(workspace_id));

-- 7. projects
CREATE POLICY projects_select_member ON public.projects FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));
CREATE POLICY projects_insert_editor ON public.projects FOR INSERT TO authenticated
WITH CHECK (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]));
CREATE POLICY projects_update_permitted ON public.projects FOR UPDATE TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]))
WITH CHECK (
  app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']::text[])
  OR (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]) AND status = 'active' AND deleted_at IS NULL)
);
CREATE POLICY projects_delete_admin ON public.projects FOR DELETE TO authenticated
USING (app.can_manage_workspace(workspace_id));

-- 8. project_documents (read-only via RLS; all writes flow atomically through public.save_project_document / restore_project_version)
CREATE POLICY docs_select_viewer ON public.project_documents FOR SELECT TO authenticated
USING (app.can_view_project(project_id));

-- 9. project_versions (immutable insert by editors; read by workspace members)
CREATE POLICY versions_select_viewer ON public.project_versions FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY versions_insert_editor ON public.project_versions FOR INSERT TO authenticated
WITH CHECK (app.can_edit_project(project_id) AND created_by = auth.uid());

-- 10. project_assets
CREATE POLICY assets_select_viewer ON public.project_assets FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY assets_insert_editor ON public.project_assets FOR INSERT TO authenticated
WITH CHECK (app.can_manage_assets(project_id) AND uploaded_by = auth.uid());
CREATE POLICY assets_update_editor ON public.project_assets FOR UPDATE TO authenticated
USING (app.can_manage_assets(project_id)) WITH CHECK (app.can_manage_assets(project_id));
CREATE POLICY assets_delete_admin ON public.project_assets FOR DELETE TO authenticated
USING (app.can_manage_assets(project_id));

-- 11. project_favorites (strictly personal)
CREATE POLICY favorites_all_self ON public.project_favorites FOR ALL TO authenticated
USING (user_id = auth.uid() AND app.can_view_project(project_id))
WITH CHECK (user_id = auth.uid() AND app.can_view_project(project_id));

-- 12. recent_projects (strictly personal)
CREATE POLICY recents_all_self ON public.recent_projects FOR ALL TO authenticated
USING (user_id = auth.uid() AND app.can_view_project(project_id))
WITH CHECK (user_id = auth.uid() AND app.can_view_project(project_id));

-- 13. project_templates
CREATE POLICY templates_select_accessible ON public.project_templates FOR SELECT TO authenticated
USING (
  visibility = 'global'
  OR (visibility = 'workspace' AND workspace_id IS NOT NULL AND app.is_workspace_member(workspace_id))
  OR (visibility = 'personal' AND created_by = auth.uid())
);
CREATE POLICY templates_write_scoped ON public.project_templates FOR INSERT TO authenticated
WITH CHECK (
  (visibility = 'personal' AND created_by = auth.uid())
  OR (visibility = 'workspace' AND workspace_id IS NOT NULL AND app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor']::text[]))
);

-- 14. notifications (read + mark read by user only; inserts reserved to trusted backend/RPCs)
CREATE POLICY notifications_select_self ON public.notifications FOR SELECT TO authenticated
USING (user_id = auth.uid());
CREATE POLICY notifications_update_read_self ON public.notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 15. activity_logs (immutable append-only read by workspace members)
CREATE POLICY activity_select_member ON public.activity_logs FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));

-- 16. workspace_usage (read-only by workspace members; mutations only by triggers)
CREATE POLICY usage_select_member ON public.workspace_usage FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));

-- 17. project_save_operations (read own/project operations; inserts strictly via save_project_document RPC)
CREATE POLICY save_ops_select_viewer ON public.project_save_operations FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
