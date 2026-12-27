import { CloudError } from "@/lib/supabase/errors";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const STORAGE_BUCKETS = {
  USER_AVATARS: "user-avatars",
  WORKSPACE_ASSETS: "workspace-assets",
  PROJECT_ASSETS: "project-assets",
  PROJECT_THUMBNAILS: "project-thumbnails",
  PROJECT_EXPORTS: "project-exports",
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "image/gif",
]);

export const MAX_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB per asset
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB per avatar

const EXTENSION_MAP: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/gif": "gif",
};

export async function validateUploadFile(
  file: File,
  opts: { maxBytes?: number; allowedMimes?: Set<string> } = {},
): Promise<{ extension: string; mimeType: string }> {
  const maxBytes = opts.maxBytes ?? MAX_ASSET_BYTES;
  const allowed = opts.allowedMimes ?? ALLOWED_IMAGE_MIME_TYPES;

  if (!allowed.has(file.type)) {
    throw new CloudError("STORAGE_UPLOAD_FAILED", `Unsupported file type "${file.type || "unknown"}".`);
  }
  if (file.size <= 0 || file.size > maxBytes) {
    throw new CloudError(
      "STORAGE_QUOTA_EXCEEDED",
      `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB upload limit.`,
    );
  }

  // Treat SVG safely: reject embedded script tags, event handlers, or javascript: URIs.
  if (file.type === "image/svg+xml") {
    const text =
      typeof file.text === "function"
        ? await file.text()
        : await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ""));
            reader.onerror = () => reject(reader.error ?? new Error("Failed to read SVG file."));
            reader.readAsText(file);
          });
    if (/<script\b/i.test(text) || /\son[a-z]+\s*=/i.test(text) || /javascript:/i.test(text)) {
      throw new CloudError(
        "STORAGE_UPLOAD_FAILED",
        "Uploaded SVG contains unsafe active scripts or event attributes and was blocked.",
      );
    }
  }

  return {
    mimeType: file.type,
    extension: EXTENSION_MAP[file.type] ?? "bin",
  };
}

export function buildProjectAssetObjectPath(params: {
  workspaceId: string;
  projectId: string;
  assetId: string;
  objectId: string;
  extension: string;
}): string {
  return `${params.workspaceId}/${params.projectId}/${params.assetId}/${params.objectId}.${params.extension}`;
}

export function buildAvatarObjectPath(userId: string, assetId: string, extension = "webp"): string {
  return `${userId}/${assetId}.${extension}`;
}

export async function createSignedAssetUrl(
  bucket: string,
  path: string,
  expiresInSeconds = 900,
): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;

  const { data, error } = await client.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
