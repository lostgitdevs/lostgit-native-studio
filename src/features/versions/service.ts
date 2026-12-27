import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Json } from "@/lib/supabase/database.types";
import { CloudError, mapSupabaseError } from "@/lib/supabase/errors";
import { validateAppSchema } from "@/schemas/appSchema";
import { useProjectsStore } from "@/stores/projects-store";
import type { AppSchema } from "@/types";
import type { CloudProjectVersion, VersionType } from "@/types/cloud";

export async function listProjectVersions(projectId: string): Promise<CloudProjectVersion[]> {
  if (isSupabaseConfigured()) {
    const client = getSupabaseBrowserClient();
    if (client) {
      const { data, error } = await client
        .from("project_versions")
        .select("id, project_id, revision, schema_version, title, description, snapshot, version_type, created_by, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          projectId: row.project_id,
          revision: row.revision,
          schemaVersion: row.schema_version,
          title: row.title,
          description: row.description,
          snapshot: row.snapshot as unknown as AppSchema,
          versionType: row.version_type,
          createdBy: row.created_by,
          createdAt: row.created_at,
        }));
      }
    }
  }

  // Offline / local fallback
  const local = useProjectsStore.getState().versions[projectId] ?? [];
  return local.map((v, idx) => ({
    id: v.id,
    projectId,
    revision: local.length - idx,
    schemaVersion: v.schema.schemaVersion,
    title: v.label,
    description: "",
    snapshot: v.schema,
    versionType: "manual",
    createdBy: v.author,
    authorName: v.author,
    createdAt: v.createdAt,
  }));
}

export async function createProjectVersion(params: {
  projectId: string;
  revision: number;
  title: string;
  description?: string;
  snapshot: AppSchema;
  versionType?: VersionType;
  userId?: string;
  authorName?: string;
}): Promise<CloudProjectVersion | null> {
  const validated = validateAppSchema(params.snapshot);
  if (!validated.ok) throw new CloudError("DOCUMENT_INVALID", validated.error);

  if (isSupabaseConfigured() && params.userId) {
    const client = getSupabaseBrowserClient();
    if (client) {
      const { data, error } = await client
        .from("project_versions")
        .insert({
          project_id: params.projectId,
          revision: params.revision,
          schema_version: validated.data.schemaVersion,
          title: params.title.trim(),
          description: params.description?.trim() ?? "",
          snapshot: validated.data as unknown as Json,
          version_type: params.versionType ?? "manual",
          created_by: params.userId,
        })
        .select("*")
        .single();

      if (error) throw mapSupabaseError(error, "Could not create cloud snapshot.");
      return {
        id: data.id,
        projectId: data.project_id,
        revision: data.revision,
        schemaVersion: data.schema_version,
        title: data.title,
        description: data.description,
        snapshot: validated.data,
        versionType: data.version_type,
        createdBy: data.created_by,
        createdAt: data.created_at,
      };
    }
  }

  useProjectsStore.getState().saveSnapshot(params.projectId, params.title.trim(), params.authorName);
  return null;
}

export async function restoreCloudProjectVersion(params: {
  projectId: string;
  versionId: string;
  expectedRevision: number;
}): Promise<{ newRevision: number }> {
  const client = getSupabaseBrowserClient();
  if (!client || !isSupabaseConfigured()) {
    const ok = useProjectsStore.getState().restoreSnapshot(params.projectId, params.versionId);
    if (!ok) throw new CloudError("PROJECT_NOT_FOUND", "Snapshot not found locally.");
    return { newRevision: params.expectedRevision + 1 };
  }

  const { data, error } = await client.rpc("restore_project_version", {
    p_project_id: params.projectId,
    p_version_id: params.versionId,
    p_expected_revision: params.expectedRevision,
  });

  if (error) throw mapSupabaseError(error, "Unable to restore project version.");
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.status !== "ok" || row.new_revision === null) {
    throw new CloudError(
      (row?.code as CloudError["code"]) ?? "CLOUD_SAVE_FAILED",
      row?.code === "REVISION_CONFLICT"
        ? "Cannot restore onto stale revision. Refresh the project first."
        : "Version restoration failed.",
    );
  }
  return { newRevision: row.new_revision };
}
