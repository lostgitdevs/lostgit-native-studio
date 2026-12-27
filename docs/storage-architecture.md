# Storage Architecture — LostGit Native Studio

## Private Buckets (`supabase/migrations/20261226000015_storage_policies.sql`)
All 5 buckets are created with `public = false`:
- `user-avatars`: `{user_id}/{asset_id}.webp` (2 MB limit)
- `workspace-assets`: `{workspace_id}/{asset_id}.{ext}` (10 MB limit)
- `project-assets`: `{workspace_id}/{project_id}/{asset_id}/{object_id}.{ext}` (10 MB limit)
- `project-thumbnails`: `{workspace_id}/{project_id}/{object_id}.webp` (5 MB limit)
- `project-exports`: `{workspace_id}/{project_id}/{export_id}.lostgit` (50 MB limit)

## Security & Upload Lifecycle
1. `validateUploadFile()` validates allowed MIME types, file sizes, and blocks active `<script>` or `on*=` attributes inside `image/svg+xml` uploads.
2. `uploadCloudProjectAsset()` registers a `pending` metadata row in `project_assets` before uploading the binary to private storage.
3. Upon successful upload, the metadata row transitions to `ready` and a short-lived signed URL (`900s`) is minted without storing expiring URLs inside `AppSchema`.
4. Failed uploads mark metadata `failed`, trigger compensating removal of orphaned objects, and allow `supabase/functions/asset-cleanup` to purge failed/deleted records safely.
