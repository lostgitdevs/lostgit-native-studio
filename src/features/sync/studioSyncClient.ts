import { CloudProjectRepository } from "@/features/projects/repositories/ProjectRepository";
import { saveSyncMeta, ProjectSyncEngine } from "@/features/sync/SyncEngine";
import { studioDb } from "@/lib/storage/db";
import { validateAppSchema } from "@/schemas/appSchema";
import { useProjectsStore } from "@/stores/projects-store";
import type { Project } from "@/types";

const cloudRepo = new CloudProjectRepository();

export const studioSyncEngine = new ProjectSyncEngine({
  saveDocument: (params) => cloudRepo.saveProjectDocument(params),
  fetchLatestRevision: async (projectId) => {
    const doc = await cloudRepo.getProjectDocument(projectId);
    if (!doc) return null;
    return { revision: doc.revision, document: doc.document };
  },
});

export async function listMigratableLocalProjects(): Promise<Project[]> {
  const localProjects = useProjectsStore.getState().projects;
  if (!studioDb) return localProjects;
  try {
    const synced = await studioDb.syncMeta.toArray();
    const mappedLocalIds = new Set(synced.filter((s) => Boolean(s.remoteProjectId)).map((s) => s.localProjectId));
    return localProjects.filter((p) => !mappedLocalIds.has(p.id));
  } catch {
    return localProjects;
  }
}

export async function migrateLocalProjectsToCloud(params: {
  projectIds: string[];
  workspaceId: string;
  accountId: string;
  onProgress?: (done: number, total: number, projectName: string) => void;
}): Promise<{ migrated: { localId: string; remoteId: string }[]; failed: { localId: string; error: string }[] }> {
  const projects = useProjectsStore.getState().projects.filter((p) => params.projectIds.includes(p.id));
  const migrated: { localId: string; remoteId: string }[] = [];
  const failed: { localId: string; error: string }[] = [];

  for (let i = 0; i < projects.length; i++) {
    const p = projects[i]!;
    params.onProgress?.(i, projects.length, p.name);
    const check = validateAppSchema(p.app);
    if (!check.ok) {
      failed.push({ localId: p.id, error: check.error });
      continue;
    }
    try {
      const created = await cloudRepo.createProject({
        workspaceId: params.workspaceId,
        name: p.name,
        description: p.description,
        supportedPlatforms: p.platforms,
        document: check.data,
      });
      await saveSyncMeta({
        localProjectId: p.id,
        remoteProjectId: created.project.id,
        accountId: params.accountId,
        workspaceId: params.workspaceId,
        lastConfirmedRevision: created.document.revision,
        baselineDocument: structuredClone(check.data),
        localSeq: 0,
        pendingOperationId: null,
        lastSyncedAt: new Date().toISOString(),
        state: "synced",
        retryCount: 0,
        lastErrorCode: null,
        lastErrorMessage: null,
      });
      migrated.push({ localId: p.id, remoteId: created.project.id });
    } catch (err) {
      failed.push({ localId: p.id, error: err instanceof Error ? err.message : "Upload failed" });
    }
  }

  return { migrated, failed };
}
