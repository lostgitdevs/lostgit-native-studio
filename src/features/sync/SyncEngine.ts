import { saveAutosave, studioDb } from "@/lib/storage/db";
import type { AppSchema } from "@/types";
import type {
  AppErrorCode,
  PendingSyncOperation,
  SaveDocumentResult,
  SyncMetadata,
  SyncState,
} from "@/types/cloud";

export interface SyncTransport {
  saveDocument: (params: {
    projectId: string;
    expectedRevision: number;
    operationId: string;
    document: AppSchema;
    digest: string;
  }) => Promise<SaveDocumentResult>;
  fetchLatestRevision: (projectId: string) => Promise<{ revision: number; document: AppSchema } | null>;
}

const NON_RETRYABLE: Set<AppErrorCode> = new Set([
  "DOCUMENT_INVALID",
  "SCHEMA_UNSUPPORTED",
  "REVISION_CONFLICT",
  "PROJECT_ACCESS_DENIED",
  "WORKSPACE_ACCESS_DENIED",
  "AUTH_REQUIRED",
]);

export function computeBackoffMs(attempts: number): number {
  const base = Math.min(30_000, 800 * Math.pow(2, Math.min(attempts, 6)));
  const jitter = Math.round(Math.random() * 400);
  return base + jitter;
}

export async function digestDocument(doc: AppSchema): Promise<string> {
  const serialized = JSON.stringify(doc);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(serialized));
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return `len_${serialized.length}_${doc.screens.length}`;
}

export async function loadSyncMeta(localProjectId: string): Promise<SyncMetadata | null> {
  if (!studioDb) return null;
  try {
    return (await studioDb.syncMeta.get(localProjectId)) ?? null;
  } catch {
    return null;
  }
}

export async function saveSyncMeta(meta: SyncMetadata): Promise<void> {
  if (!studioDb) return;
  try {
    await studioDb.syncMeta.put(meta);
  } catch {
    // Safe no-op in environments without IndexedDB
  }
}

export async function listPendingOperations(accountId?: string): Promise<PendingSyncOperation[]> {
  if (!studioDb) return [];
  try {
    const rows = await studioDb.syncQueue.toArray();
    return accountId ? rows.filter((r) => r.accountId === accountId) : rows;
  } catch {
    return [];
  }
}

export function createInitialSyncMeta(params: {
  localProjectId: string;
  remoteProjectId?: string | null;
  accountId?: string | null;
  workspaceId?: string | null;
  revision?: number;
  baselineDocument?: AppSchema | null;
}): SyncMetadata {
  const isCloud = Boolean(params.remoteProjectId && params.accountId);
  return {
    localProjectId: params.localProjectId,
    remoteProjectId: params.remoteProjectId ?? null,
    accountId: params.accountId ?? null,
    workspaceId: params.workspaceId ?? null,
    lastConfirmedRevision: params.revision ?? 1,
    baselineDocument: params.baselineDocument ? structuredClone(params.baselineDocument) : null,
    localSeq: 0,
    pendingOperationId: null,
    lastSyncedAt: isCloud ? new Date().toISOString() : null,
    state: isCloud ? "synced" : "local_only",
    retryCount: 0,
    lastErrorCode: null,
    lastErrorMessage: null,
  };
}

/**
 * Per-project ordered synchronization engine coordinating IndexedDB persistence and atomic cloud RPC saves.
 * Guarantees local saves never block, stale revisions trigger explicit conflict states, and different accounts never mix queues.
 */
export class ProjectSyncEngine {
  private readonly metaByProject = new Map<string, SyncMetadata>();
  private readonly inflightByProject = new Map<string, Promise<SyncMetadata>>();
  private readonly listeners = new Set<(projectId: string, meta: SyncMetadata) => void>();
  private channel: BroadcastChannel | null = null;

  constructor(private readonly transport: SyncTransport) {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        this.channel = new BroadcastChannel("lostgit_studio_sync");
      } catch {
        this.channel = null;
      }
    }
  }

  subscribe(listener: (projectId: string, meta: SyncMetadata) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(projectId: string, meta: SyncMetadata) {
    this.metaByProject.set(projectId, meta);
    for (const listener of this.listeners) {
      listener(projectId, meta);
    }
  }

  getState(projectId: string): SyncMetadata | null {
    return this.metaByProject.get(projectId) ?? null;
  }

  async initProject(params: {
    localProjectId: string;
    remoteProjectId?: string | null;
    accountId?: string | null;
    workspaceId?: string | null;
    revision?: number;
    baselineDocument?: AppSchema | null;
  }): Promise<SyncMetadata> {
    const existing = (await loadSyncMeta(params.localProjectId)) ?? this.metaByProject.get(params.localProjectId);
    const meta =
      existing && existing.accountId === (params.accountId ?? null)
        ? existing
        : createInitialSyncMeta(params);
    await saveSyncMeta(meta);
    this.emit(params.localProjectId, meta);
    return meta;
  }

  async recordLocalEdit(projectId: string, doc: AppSchema): Promise<SyncMetadata> {
    await saveAutosave(projectId, doc);
    const current =
      this.metaByProject.get(projectId) ??
      (await loadSyncMeta(projectId)) ??
      createInitialSyncMeta({ localProjectId: projectId });

    const nextState: SyncState =
      current.remoteProjectId && current.accountId ? "pending_sync" : "saved_locally";

    const updated: SyncMetadata = {
      ...current,
      localSeq: current.localSeq + 1,
      pendingOperationId:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
      state: current.state === "conflict" ? "conflict" : nextState,
    };

    if (studioDb && updated.remoteProjectId && updated.accountId && updated.pendingOperationId) {
      try {
        await studioDb.syncQueue.put({
          operationId: updated.pendingOperationId,
          projectId,
          accountId: updated.accountId,
          workspaceId: updated.workspaceId ?? "",
          expectedRevision: updated.lastConfirmedRevision,
          document: structuredClone(doc),
          schemaVersion: doc.schemaVersion,
          createdAt: new Date().toISOString(),
          attempts: 0,
          nextAttemptAt: Date.now(),
        });
      } catch {
        // Ignore IndexedDB quota/missing issues safely
      }
    }

    await saveSyncMeta(updated);
    this.emit(projectId, updated);
    return updated;
  }

  async flushCloudSave(
    projectId: string,
    doc: AppSchema,
    activeAccountId: string | null,
  ): Promise<SyncMetadata> {
    // Coalesce concurrent flushes per project so older writes never overtake newer ones
    const existing = this.inflightByProject.get(projectId);
    if (existing) {
      return existing;
    }

    const work = this.executeFlush(projectId, doc, activeAccountId).finally(() => {
      this.inflightByProject.delete(projectId);
    });
    this.inflightByProject.set(projectId, work);
    return work;
  }

  private async executeFlush(
    projectId: string,
    doc: AppSchema,
    activeAccountId: string | null,
  ): Promise<SyncMetadata> {
    const current =
      this.metaByProject.get(projectId) ??
      (await loadSyncMeta(projectId)) ??
      createInitialSyncMeta({ localProjectId: projectId });

    // Strict account isolation: never upload queued writes from a different account
    if (!current.remoteProjectId || !current.accountId || current.accountId !== activeAccountId) {
      const localOnly: SyncMetadata = { ...current, state: "saved_locally" };
      this.emit(projectId, localOnly);
      return localOnly;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const offlineMeta: SyncMetadata = {
        ...current,
        state: "offline",
        lastErrorCode: "NETWORK_OFFLINE",
        lastErrorMessage: "Offline — changes saved locally",
      };
      await saveSyncMeta(offlineMeta);
      this.emit(projectId, offlineMeta);
      return offlineMeta;
    }

    const syncingMeta: SyncMetadata = { ...current, state: "syncing", lastErrorCode: null, lastErrorMessage: null };
    this.emit(projectId, syncingMeta);

    const opId =
      current.pendingOperationId ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`);

    const digest = await digestDocument(doc);
    const res = await this.transport.saveDocument({
      projectId: current.remoteProjectId,
      expectedRevision: current.lastConfirmedRevision,
      operationId: opId,
      document: doc,
      digest,
    });

    if (res.ok) {
      const syncedMeta: SyncMetadata = {
        ...current,
        lastConfirmedRevision: res.revision,
        baselineDocument: structuredClone(doc),
        pendingOperationId: null,
        lastSyncedAt: res.updatedAt,
        state: "synced",
        retryCount: 0,
        lastErrorCode: null,
        lastErrorMessage: null,
      };
      if (studioDb) {
        try {
          await studioDb.syncQueue.where("projectId").equals(projectId).delete();
        } catch {
          // ignore
        }
      }
      await saveSyncMeta(syncedMeta);
      this.emit(projectId, syncedMeta);
      this.channel?.postMessage({ type: "synced", projectId, revision: res.revision });
      return syncedMeta;
    }

    const nextState: SyncState =
      res.code === "REVISION_CONFLICT"
        ? "conflict"
        : res.code === "PROJECT_ACCESS_DENIED" || res.code === "WORKSPACE_ACCESS_DENIED"
          ? "permission_revoked"
          : res.code === "NETWORK_OFFLINE"
            ? "offline"
            : "sync_failed";

    const failedMeta: SyncMetadata = {
      ...current,
      state: nextState,
      retryCount: NON_RETRYABLE.has(res.code) ? current.retryCount : current.retryCount + 1,
      lastErrorCode: res.code,
      lastErrorMessage: res.message,
    };

    await saveSyncMeta(failedMeta);
    this.emit(projectId, failedMeta);
    return failedMeta;
  }

  clearMemoryCachesForAccountSwitch() {
    this.metaByProject.clear();
    this.inflightByProject.clear();
  }
}

export function formatSyncStatusLabel(state: SyncState): {
  label: string;
  tone: "green" | "blue" | "amber" | "orange" | "red";
} {
  switch (state) {
    case "synced":
      return { label: "Saved to cloud", tone: "green" };
    case "syncing":
      return { label: "Saving to cloud...", tone: "blue" };
    case "pending_sync":
      return { label: "Pending cloud sync", tone: "amber" };
    case "saved_locally":
    case "local_only":
      return { label: "Saved on this device", tone: "amber" };
    case "offline":
      return { label: "Offline — saved locally", tone: "orange" };
    case "conflict":
      return { label: "Sync conflict", tone: "red" };
    case "permission_revoked":
      return { label: "Access revoked — read-only local", tone: "red" };
    case "sync_failed":
      return { label: "Unable to synchronize", tone: "red" };
    case "loading":
    default:
      return { label: "Loading...", tone: "blue" };
  }
}
