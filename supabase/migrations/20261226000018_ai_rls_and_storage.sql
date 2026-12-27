-- 018_ai_rls_and_storage.sql
-- RLS authorization for all 9 AI tables + private ai-attachments storage bucket

CREATE OR REPLACE FUNCTION app.can_access_ai_conversation(p_conversation_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.ai_conversations c
    WHERE c.id = p_conversation_id
      AND c.deleted_at IS NULL
      AND app.can_view_project(c.project_id, p_user_id)
      AND (c.created_by = p_user_id OR c.visibility = 'workspace')
  );
$$;

-- ai_conversations
CREATE POLICY ai_conv_select ON public.ai_conversations FOR SELECT TO authenticated
USING (deleted_at IS NULL AND app.can_view_project(project_id) AND (created_by = auth.uid() OR visibility = 'workspace'));
CREATE POLICY ai_conv_insert ON public.ai_conversations FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid() AND app.can_view_project(project_id));
CREATE POLICY ai_conv_update ON public.ai_conversations FOR UPDATE TO authenticated
USING (created_by = auth.uid() AND app.can_view_project(project_id))
WITH CHECK (created_by = auth.uid() AND app.can_view_project(project_id));

-- ai_messages
CREATE POLICY ai_msg_select ON public.ai_messages FOR SELECT TO authenticated
USING (app.can_access_ai_conversation(conversation_id));
CREATE POLICY ai_msg_insert_user ON public.ai_messages FOR INSERT TO authenticated
WITH CHECK (role = 'user' AND app.can_access_ai_conversation(conversation_id));

-- ai_generation_runs (read by conversation owners/workspace members; writes trusted via backend)
CREATE POLICY ai_runs_select ON public.ai_generation_runs FOR SELECT TO authenticated
USING (app.can_view_project(project_id) AND requested_by = auth.uid());

-- ai_proposals (editors can accept/reject proposals; viewers read-only on owned conversations)
CREATE POLICY ai_proposals_select ON public.ai_proposals FOR SELECT TO authenticated
USING (app.can_view_project(project_id) AND created_by = auth.uid());
CREATE POLICY ai_proposals_update_status ON public.ai_proposals FOR UPDATE TO authenticated
USING (app.can_edit_project(project_id) AND created_by = auth.uid())
WITH CHECK (app.can_edit_project(project_id) AND created_by = auth.uid());

-- ai_attachments (owner scoped)
CREATE POLICY ai_att_select ON public.ai_attachments FOR SELECT TO authenticated
USING (uploaded_by = auth.uid() AND app.can_view_project(project_id));
CREATE POLICY ai_att_insert ON public.ai_attachments FOR INSERT TO authenticated
WITH CHECK (uploaded_by = auth.uid() AND app.can_edit_project(project_id));
CREATE POLICY ai_att_delete ON public.ai_attachments FOR DELETE TO authenticated
USING (uploaded_by = auth.uid());

-- ai_project_memory (editors+ can manage project preferences)
CREATE POLICY ai_mem_select ON public.ai_project_memory FOR SELECT TO authenticated
USING (app.can_view_project(project_id));
CREATE POLICY ai_mem_write ON public.ai_project_memory FOR ALL TO authenticated
USING (app.can_edit_project(project_id)) WITH CHECK (app.can_edit_project(project_id));

-- ai_usage_events & ai_usage_reservations (read-only; written only by trusted backend)
CREATE POLICY ai_usage_select ON public.ai_usage_events FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));
CREATE POLICY ai_res_select ON public.ai_usage_reservations FOR SELECT TO authenticated
USING (app.can_manage_workspace(workspace_id));

-- ai_workspace_settings (read by members; modified only by owner/admin)
CREATE POLICY ai_settings_select ON public.ai_workspace_settings FOR SELECT TO authenticated
USING (app.is_workspace_member(workspace_id));
CREATE POLICY ai_settings_write ON public.ai_workspace_settings FOR ALL TO authenticated
USING (app.can_manage_workspace(workspace_id)) WITH CHECK (app.can_manage_workspace(workspace_id));

-- Private Storage Bucket: ai-attachments ({workspace_id}/{project_id}/{user_id}/{attachment_id})
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ai-attachments', 'ai-attachments', false, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY ai_attachments_read ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'ai-attachments'
  AND (storage.foldername(name))[3] = auth.uid()::text
  AND app.can_view_project(((storage.foldername(name))[2])::uuid)
);

CREATE POLICY ai_attachments_write ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'ai-attachments'
  AND (storage.foldername(name))[3] = auth.uid()::text
  AND app.can_edit_project(((storage.foldername(name))[2])::uuid)
);

CREATE POLICY ai_attachments_delete ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'ai-attachments'
  AND (storage.foldername(name))[3] = auth.uid()::text
);
