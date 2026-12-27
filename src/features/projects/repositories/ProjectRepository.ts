import type { AppSchema, Platform, Project } from "@/types";
import type {
  AppErrorCode,
  ProjectDocumentRecord,
  ProjectSummary,
  SaveDocumentResult,
} from "@/types/cloud";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Json } from "@/lib/supabase/database.types";
import { CloudError, isRetryableErrorCode, mapSupabaseError } from "@/lib/supabase/errors";
import { validateAppSchema } from "@/schemas/appSchema";
import { useProjectsStore } from "@/stores/projects-store";

export interface ProjectRepository {
  createProject(input: {
    workspaceId: string;
    name: string;
    description?: string;
    supportedPlatforms?: Platform[];
    document: AppSchema;
  }): Promise<{ project: ProjectSummary; document: ProjectDocumentRecord }>;
  listProjects(workspaceId?: string): Promise<ProjectSummary[]>;
  getProject(projectId: string): Promise<ProjectSummary | null>;
  getProjectDocument(projectId: string): Promise<ProjectDocumentRecord | null>;
  saveProjectDocument(params: {
    projectId: string;
    expectedRevision: number;
    operationId: string;
    document: AppSchema;
    digest?: string;
  }): Promise<SaveDocumentResult>;
  renameProject(projectId: string, name: string): Promise<void>;
  duplicateProject(projectId: string): Promise<ProjectSummary | null>;
  archiveProject(projectId: string): Promise<void>;
  restoreProject(projectId: string): Promise<void>;
  deleteProject(projectId: string): Promise<void>;
}

function mapLocalToSummary(p: Project, workspaceId = "local-workspace"): ProjectSummary {
  return {
    id: p.id,
    workspaceId,
    folderId: null,
    name: p.name,
    appName: p.appName,
    slug: p.id,
    description: p.description,
    packageName: p.packageName,
    bundleId: p.bundleId,
    supportedPlatforms: p.platforms,
    status: p.trashed ? "trashed" : p.archived ? "archived" : "active",
    buildStatus: p.buildStatus,
    favorite: p.favorite,
    backend: p.backend,
    aiProvider: p.aiProvider,
    revision: 1,
    schemaVersion: p.app.schemaVersion,
    updatedAt: p.updatedAt,
    createdAt: p.createdAt,
    source: "local",
  };
}

export class LocalProjectRepository implements ProjectRepository {
  async createProject(input: {
    workspaceId: string;
    name: string;
    description?: string;
    supportedPlatforms?: Platform[];
    document: AppSchema;
  }): Promise<{ project: ProjectSummary; document: ProjectDocumentRecord }> {
    const created = useProjectsStore.getState().createProject({
      name: input.name,
      description: input.description,
      platforms: input.supportedPlatforms,
      customApp: input.document,
    });
    return {
      project: mapLocalToSummary(created, input.workspaceId),
      document: {
        projectId: created.id,
        document: created.app,
        schemaVersion: created.app.schemaVersion,
        revision: 1,
        updatedBy: null,
        updatedAt: created.updatedAt,
      },
    };
  }

  async listProjects(): Promise<ProjectSummary[]> {
    return useProjectsStore.getState().projects.map((p) => mapLocalToSummary(p));
  }

  async getProject(projectId: string): Promise<ProjectSummary | null> {
    const found = useProjectsStore.getState().projects.find((p) => p.id === projectId);
    return found ? mapLocalToSummary(found) : null;
  }

  async getProjectDocument(projectId: string): Promise<ProjectDocumentRecord | null> {
    const found = useProjectsStore.getState().projects.find((p) => p.id === projectId);
    if (!found) return null;
    return {
      projectId: found.id,
      document: found.app,
      schemaVersion: found.app.schemaVersion,
      revision: 1,
      updatedBy: null,
      updatedAt: found.updatedAt,
    };
  }

  async saveProjectDocument(params: {
    projectId: string;
    expectedRevision: number;
    operationId: string;
    document: AppSchema;
  }): Promise<SaveDocumentResult> {
    const validated = validateAppSchema(params.document);
    if (!validated.ok) {
      return { ok: false, code: "DOCUMENT_INVALID", message: validated.error, retryable: false };
    }
    useProjectsStore.getState().updateProjectApp(params.projectId, validated.data);
    return {
      ok: true,
      revision: params.expectedRevision,
      operationId: params.operationId,
      updatedAt: new Date().toISOString(),
    };
  }

  async renameProject(projectId: string, name: string): Promise<void> {
    useProjectsStore.getState().updateProject(projectId, { name, appName: name });
  }

  async duplicateProject(projectId: string): Promise<ProjectSummary | null> {
    const dup = useProjectsStore.getState().duplicateProject(projectId);
    return dup ? mapLocalToSummary(dup) : null;
  }

  async archiveProject(projectId: string): Promise<void> {
    useProjectsStore.getState().archiveProject(projectId);
  }

  async restoreProject(projectId: string): Promise<void> {
    useProjectsStore.getState().restoreProject(projectId);
  }

  async deleteProject(projectId: string): Promise<void> {
    useProjectsStore.getState().deleteProjectPermanently(projectId);
  }
}

export class CloudProjectRepository implements ProjectRepository {
  async createProject(input: {
    workspaceId: string;
    name: string;
    description?: string;
    supportedPlatforms?: Platform[];
    document: AppSchema;
  }): Promise<{ project: ProjectSummary; document: ProjectDocumentRecord }> {
    const client = getSupabaseBrowserClient();
    if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase cloud client unavailable.");

    const validated = validateAppSchema(input.document);
    if (!validated.ok) throw new CloudError("DOCUMENT_INVALID", validated.error);

    const { data, error } = await client.rpc("create_project_atomically", {
      p_workspace_id: input.workspaceId,
      p_name: input.name,
      p_description: input.description ?? "",
      p_supported_platforms: input.supportedPlatforms ?? ["android", "ios"],
      p_document: validated.data as unknown as Json,
      p_schema_version: validated.data.schemaVersion,
    });

    if (error) throw mapSupabaseError(error, "Unable to create cloud project.");
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.project_id) throw new CloudError("CLOUD_SAVE_FAILED", "Project initialization returned empty ID.");

    const project = await this.getProject(row.project_id);
    if (!project) throw new CloudError("PROJECT_NOT_FOUND", "Created project could not be retrieved.");

    return {
      project,
      document: {
        projectId: row.project_id,
        document: validated.data,
        schemaVersion: validated.data.schemaVersion,
        revision: row.revision ?? 1,
        updatedBy: null,
        updatedAt: project.updatedAt,
      },
    };
  }

  async listProjects(workspaceId?: string): Promise<ProjectSummary[]> {
    const client = getSupabaseBrowserClient();
    if (!client) return [];

    // Lightweight summary projection — never fetches full JSONB document inside project listings
    let query = client
      .from("projects")
      .select(
        "id, workspace_id, folder_id, name, slug, description, supported_platforms, status, settings, created_at, updated_at",
      )
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(100);

    if (workspaceId) {
      query = query.eq("workspace_id", workspaceId);
    }

    const { data, error } = await query;
    if (error) throw mapSupabaseError(error, "Could not list cloud projects.");

    return (data ?? []).map((p) => {
      const settings = (p.settings as Record<string, string> | null) ?? {};
      return {
        id: p.id,
        workspaceId: p.workspace_id,
        folderId: p.folder_id,
        name: p.name,
        appName: settings.appName ?? p.name,
        slug: p.slug,
        description: p.description,
        packageName: settings.packageName ?? `com.lostgit.${p.slug}`,
        bundleId: settings.bundleId ?? `com.lostgit.${p.slug}`,
        supportedPlatforms: (p.supported_platforms as Platform[]) ?? ["android", "ios"],
        status: p.status,
        buildStatus: (settings.buildStatus as ProjectSummary["buildStatus"]) ?? "none",
        favorite: false,
        backend: settings.backend ?? "Supabase",
        aiProvider: settings.aiProvider ?? "Claude",
        revision: 1,
        schemaVersion: 1,
        updatedAt: p.updated_at,
        createdAt: p.created_at,
        source: "cloud",
      };
    });
  }

  async getProject(projectId: string): Promise<ProjectSummary | null> {
    const client = getSupabaseBrowserClient();
    if (!client) return null;

    const { data, error } = await client
      .from("projects")
      .select("id, workspace_id, folder_id, name, slug, description, supported_platforms, status, settings, created_at, updated_at")
      .eq("id", projectId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) throw mapSupabaseError(error, "Could not load project summary.");
    if (!data) return null;

    const settings = (data.settings as Record<string, string> | null) ?? {};
    return {
      id: data.id,
      workspaceId: data.workspace_id,
      folderId: data.folder_id,
      name: data.name,
      appName: settings.appName ?? data.name,
      slug: data.slug,
      description: data.description,
      packageName: settings.packageName ?? `com.lostgit.${data.slug}`,
      bundleId: settings.bundleId ?? `com.lostgit.${data.slug}`,
      supportedPlatforms: (data.supported_platforms as Platform[]) ?? ["android", "ios"],
      status: data.status,
      buildStatus: (settings.buildStatus as ProjectSummary["buildStatus"]) ?? "none",
      favorite: false,
      backend: settings.backend ?? "Supabase",
      aiProvider: settings.aiProvider ?? "Claude",
      revision: 1,
      schemaVersion: 1,
      updatedAt: data.updated_at,
      createdAt: data.created_at,
      source: "cloud",
    };
  }

  async getProjectDocument(projectId: string): Promise<ProjectDocumentRecord | null> {
    const client = getSupabaseBrowserClient();
    if (!client) return null;

    const { data, error } = await client
      .from("project_documents")
      .select("project_id, document, schema_version, revision, updated_by, updated_at")
      .eq("project_id", projectId)
      .maybeSingle();

    if (error) throw mapSupabaseError(error, "Could not load cloud application document.");
    if (!data) return null;

    const validated = validateAppSchema(data.document);
    if (!validated.ok) {
      // Never silently overwrite malformed cloud document with a blank schema
      throw new CloudError("DOCUMENT_INVALID", `Cloud document validation failed: ${validated.error}`);
    }

    return {
      projectId: data.project_id,
      document: validated.data,
      schemaVersion: data.schema_version,
      revision: data.revision,
      updatedBy: data.updated_by,
      updatedAt: data.updated_at,
    };
  }

  async saveProjectDocument(params: {
    projectId: string;
    expectedRevision: number;
    operationId: string;
    document: AppSchema;
    digest?: string;
  }): Promise<SaveDocumentResult> {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return {
        ok: false,
        code: "AUTH_REQUIRED",
        message: "Not connected to cloud backend.",
        retryable: false,
      };
    }

    const validated = validateAppSchema(params.document);
    if (!validated.ok) {
      return { ok: false, code: "DOCUMENT_INVALID", message: validated.error, retryable: false };
    }

    const { data, error } = await client.rpc("save_project_document", {
      p_project_id: params.projectId,
      p_expected_revision: params.expectedRevision,
      p_operation_id: params.operationId,
      p_document: validated.data as unknown as Json,
      p_schema_version: validated.data.schemaVersion,
      p_request_digest: params.digest ?? "",
    });

    if (error) {
      const mapped = mapSupabaseError(error, "Cloud save request failed.");
      return {
        ok: false,
        code: mapped.code,
        message: mapped.message,
        retryable: mapped.retryable,
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { ok: false, code: "CLOUD_SAVE_FAILED", message: "Empty response from cloud save RPC.", retryable: true };
    }

    if (row.status === "ok" && row.revision !== null) {
      return {
        ok: true,
        revision: row.revision,
        operationId: params.operationId,
        alreadyApplied: Boolean(row.already_applied),
        updatedAt: row.updated_at ?? new Date().toISOString(),
      };
    }

    const code = (row.code as AppErrorCode) || "CLOUD_SAVE_FAILED";
    return {
      ok: false,
      code,
      message:
        code === "REVISION_CONFLICT"
          ? "Another session modified this project in the cloud."
          : `Cloud save rejected (${code}).`,
      serverRevision: row.revision ?? undefined,
      retryable: isRetryableErrorCode(code),
    };
  }

  async renameProject(projectId: string, name: string): Promise<void> {
    const client = getSupabaseBrowserClient();
    if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
    const { error } = await client.from("projects").update({ name: name.trim() }).eq("id", projectId);
    if (error) throw mapSupabaseError(error, "Unable to rename project.");
  }

  async duplicateProject(projectId: string): Promise<ProjectSummary | null> {
    const src = await this.getProject(projectId);
    const doc = await this.getProjectDocument(projectId);
    if (!src || !doc) return null;
    const created = await this.createProject({
      workspaceId: src.workspaceId,
      name: `${src.name} Copy`,
      description: src.description,
      supportedPlatforms: src.supportedPlatforms,
      document: { ...structuredClone(doc.document), name: `${doc.document.name} Copy` },
    });
    return created.project;
  }

  async archiveProject(projectId: string): Promise<void> {
    const client = getSupabaseBrowserClient();
    if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
    const { error } = await client
      .from("projects")
      .update({ status: "archived", archived_at: new Date().toISOString() })
      .eq("id", projectId);
    if (error) throw mapSupabaseError(error, "Unable to archive project.");
  }

  async restoreProject(projectId: string): Promise<void> {
    const client = getSupabaseBrowserClient();
    if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
    const { error } = await client
      .from("projects")
      .update({ status: "active", archived_at: null, deleted_at: null })
      .eq("id", projectId);
    if (error) throw mapSupabaseError(error, "Unable to restore project.");
  }

  async deleteProject(projectId: string): Promise<void> {
    const client = getSupabaseBrowserClient();
    if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
    const { error } = await client
      .from("projects")
      .update({ status: "trashed", deleted_at: new Date().toISOString() })
      .eq("id", projectId);
    if (error) throw mapSupabaseError(error, "Unable to move project to trash.");
  }
}

export class HybridProjectRepository implements ProjectRepository {
  private readonly local = new LocalProjectRepository();
  private readonly cloud = new CloudProjectRepository();

  constructor(private readonly isCloudActive: () => boolean) {}

  async createProject(input: Parameters<ProjectRepository["createProject"]>[0]) {
    if (this.isCloudActive() && isSupabaseConfigured()) {
      return this.cloud.createProject(input);
    }
    return this.local.createProject(input);
  }

  async listProjects(workspaceId?: string) {
    const localList = await this.local.listProjects();
    if (!this.isCloudActive() || !isSupabaseConfigured()) return localList;
    try {
      const cloudList = await this.cloud.listProjects(workspaceId);
      const seen = new Set(cloudList.map((c) => c.id));
      return [...cloudList, ...localList.filter((l) => !seen.has(l.id))];
    } catch {
      return localList;
    }
  }

  async getProject(projectId: string) {
    if (this.isCloudActive() && isSupabaseConfigured()) {
      try {
        const cloud = await this.cloud.getProject(projectId);
        if (cloud) return cloud;
      } catch {
        // Fallback to local copy if offline
      }
    }
    return this.local.getProject(projectId);
  }

  async getProjectDocument(projectId: string) {
    if (this.isCloudActive() && isSupabaseConfigured()) {
      try {
        const doc = await this.cloud.getProjectDocument(projectId);
        if (doc) return doc;
      } catch (err) {
        if (err instanceof CloudError && err.code === "DOCUMENT_INVALID") throw err;
      }
    }
    return this.local.getProjectDocument(projectId);
  }

  async saveProjectDocument(
    params: Parameters<ProjectRepository["saveProjectDocument"]>[0],
  ): Promise<SaveDocumentResult> {
    // Always preserve local copy first; never claim cloud save before RPC confirms
    const localRes = await this.local.saveProjectDocument(params);
    if (!localRes.ok) return localRes;
    if (!this.isCloudActive() || !isSupabaseConfigured()) {
      return localRes;
    }
    return this.cloud.saveProjectDocument(params);
  }

  async renameProject(projectId: string, name: string) {
    await this.local.renameProject(projectId, name);
    if (this.isCloudActive() && isSupabaseConfigured()) {
      await this.cloud.renameProject(projectId, name);
    }
  }

  async duplicateProject(projectId: string) {
    if (this.isCloudActive() && isSupabaseConfigured()) {
      return this.cloud.duplicateProject(projectId);
    }
    return this.local.duplicateProject(projectId);
  }

  async archiveProject(projectId: string) {
    await this.local.archiveProject(projectId);
    if (this.isCloudActive() && isSupabaseConfigured()) {
      await this.cloud.archiveProject(projectId);
    }
  }

  async restoreProject(projectId: string) {
    await this.local.restoreProject(projectId);
    if (this.isCloudActive() && isSupabaseConfigured()) {
      await this.cloud.restoreProject(projectId);
    }
  }

  async deleteProject(projectId: string) {
    await this.local.deleteProject(projectId);
    if (this.isCloudActive() && isSupabaseConfigured()) {
      await this.cloud.deleteProject(projectId);
    }
  }
}
