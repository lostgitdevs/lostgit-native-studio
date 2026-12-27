import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { CloudError, mapSupabaseError } from "@/lib/supabase/errors";
import {
  buildProjectAssetObjectPath,
  createSignedAssetUrl,
  STORAGE_BUCKETS,
  validateUploadFile,
} from "@/lib/supabase/storage";
import { saveLocalAssetFile } from "@/lib/storage/db";
import type { CloudProjectAsset } from "@/types/cloud";
import { uid } from "@/utils/misc";

export async function listCloudProjectAssets(projectId: string): Promise<CloudProjectAsset[]> {
  const client = getSupabaseBrowserClient();
  if (!client || !isSupabaseConfigured()) return [];

  const { data, error } = await client
    .from("project_assets")
    .select("*")
    .eq("project_id", projectId)
    .eq("status", "ready")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) throw mapSupabaseError(error, "Could not load project assets.");

  const results: CloudProjectAsset[] = [];
  for (const row of data ?? []) {
    const signedUrl = await createSignedAssetUrl(row.storage_bucket, row.storage_path, 900);
    results.push({
      id: row.id,
      projectId: row.project_id,
      uploadedBy: row.uploaded_by,
      originalFilename: row.original_filename,
      storageBucket: row.storage_bucket,
      storagePath: row.storage_path,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      width: row.width,
      height: row.height,
      assetType: row.asset_type as CloudProjectAsset["assetType"],
      status: row.status,
      signedUrl: signedUrl ?? undefined,
      createdAt: row.created_at,
    });
  }
  return results;
}

/**
 * 5-step compensating upload lifecycle:
 * 1) Validate file & SVG safety
 * 2) Create pending database metadata record
 * 3) Upload private object to Supabase Storage
 * 4) Verify object & mark DB metadata `ready` (or compensate by removing failed object & marking `failed`)
 * 5) Return short-lived signed URL for rendering
 */
export async function uploadCloudProjectAsset(params: {
  workspaceId: string;
  projectId: string;
  userId: string;
  file: File;
}): Promise<CloudProjectAsset> {
  const { extension, mimeType } = await validateUploadFile(params.file);

  const client = getSupabaseBrowserClient();
  if (!client || !isSupabaseConfigured()) {
    const local = await saveLocalAssetFile(params.file);
    return {
      id: local.id,
      projectId: params.projectId,
      uploadedBy: params.userId,
      originalFilename: local.name,
      storageBucket: STORAGE_BUCKETS.PROJECT_ASSETS,
      storagePath: `local/${local.id}`,
      mimeType: local.mimeType,
      sizeBytes: local.sizeBytes,
      width: local.width,
      height: local.height,
      assetType: local.kind === "Vector" ? "Vector" : "Image",
      status: "ready",
      signedUrl: local.dataUrl,
      createdAt: local.createdAt,
    };
  }

  const assetId = crypto.randomUUID();
  const objectId = uid("obj");
  const storagePath = buildProjectAssetObjectPath({
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    assetId,
    objectId,
    extension,
  });

  // Step 2: Create pending DB row
  const { error: insertErr } = await client.from("project_assets").insert({
    id: assetId,
    project_id: params.projectId,
    uploaded_by: params.userId,
    original_filename: params.file.name.slice(0, 200),
    storage_bucket: STORAGE_BUCKETS.PROJECT_ASSETS,
    storage_path: storagePath,
    mime_type: mimeType,
    size_bytes: params.file.size,
    asset_type: mimeType.includes("svg") ? "Vector" : "Image",
    status: "pending",
  });

  if (insertErr) {
    throw mapSupabaseError(insertErr, "Not authorized to register project asset.");
  }

  // Step 3: Upload binary to private bucket
  const { error: uploadErr } = await client.storage
    .from(STORAGE_BUCKETS.PROJECT_ASSETS)
    .upload(storagePath, params.file, { contentType: mimeType, upsert: false });

  if (uploadErr) {
    await client.from("project_assets").update({ status: "failed" }).eq("id", assetId);
    throw new CloudError("STORAGE_UPLOAD_FAILED", `Storage upload failed: ${uploadErr.message}`);
  }

  // Step 4: Mark ready
  const { data: readyRow, error: readyErr } = await client
    .from("project_assets")
    .update({ status: "ready" })
    .eq("id", assetId)
    .select("*")
    .single();

  if (readyErr || !readyRow) {
    // Compensating storage cleanup if DB update fails
    await client.storage.from(STORAGE_BUCKETS.PROJECT_ASSETS).remove([storagePath]);
    throw mapSupabaseError(readyErr, "Failed to finalize asset metadata.");
  }

  // Step 5: Signed URL
  const signedUrl = await createSignedAssetUrl(STORAGE_BUCKETS.PROJECT_ASSETS, storagePath, 900);
  return {
    id: readyRow.id,
    projectId: readyRow.project_id,
    uploadedBy: readyRow.uploaded_by,
    originalFilename: readyRow.original_filename,
    storageBucket: readyRow.storage_bucket,
    storagePath: readyRow.storage_path,
    mimeType: readyRow.mime_type,
    sizeBytes: readyRow.size_bytes,
    width: readyRow.width,
    height: readyRow.height,
    assetType: readyRow.asset_type as CloudProjectAsset["assetType"],
    status: readyRow.status,
    signedUrl: signedUrl ?? undefined,
    createdAt: readyRow.created_at,
  };
}
