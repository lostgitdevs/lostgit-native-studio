-- 015_storage_policies.sql
-- Private Storage buckets & database-backed storage.objects RLS authorization

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('user-avatars', 'user-avatars', false, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('workspace-assets', 'workspace-assets', false, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('project-assets', 'project-assets', false, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']),
  ('project-thumbnails', 'project-thumbnails', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('project-exports', 'project-exports', false, 52428800, ARRAY['application/zip', 'application/json'])
ON CONFLICT (id) DO NOTHING;

-- User Avatars: only owner can upload/modify; teammates or self can read
CREATE POLICY avatars_read ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'user-avatars'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm_me
      JOIN public.workspace_members wm_other ON wm_me.workspace_id = wm_other.workspace_id
      WHERE wm_me.user_id = auth.uid()
        AND wm_me.status = 'active'
        AND wm_other.user_id::text = (storage.foldername(name))[1]
    )
  )
);

CREATE POLICY avatars_write_self ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'user-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY avatars_delete_self ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'user-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Project Assets & Thumbnails: path {workspace_id}/{project_id}/{asset_id}/{object_id}.{ext}
CREATE POLICY project_assets_read ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id IN ('project-assets', 'project-thumbnails', 'project-exports')
  AND app.can_view_project(((storage.foldername(name))[2])::uuid)
);

CREATE POLICY project_assets_upload ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id IN ('project-assets', 'project-thumbnails', 'project-exports')
  AND app.can_manage_assets(((storage.foldername(name))[2])::uuid)
);

CREATE POLICY project_assets_delete ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id IN ('project-assets', 'project-thumbnails', 'project-exports')
  AND app.can_manage_assets(((storage.foldername(name))[2])::uuid)
);

-- Workspace Assets: path {workspace_id}/{asset_id}.{ext}
CREATE POLICY workspace_assets_read ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'workspace-assets'
  AND app.is_workspace_member(((storage.foldername(name))[1])::uuid)
);

CREATE POLICY workspace_assets_write ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'workspace-assets'
  AND app.has_workspace_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'admin', 'editor']::text[])
);
