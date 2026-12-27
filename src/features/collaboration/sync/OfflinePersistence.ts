import type * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";

export interface OfflineNamespaceConfig {
  accountId: string;
  workspaceId: string;
  projectId: string;
  branchId: string;
  documentEpoch: number;
}

export function buildCollabIndexedDbName(cfg: OfflineNamespaceConfig): string {
  const safe = (v: string) => v.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `lostgit_collab_${safe(cfg.accountId)}_${safe(cfg.workspaceId)}_${safe(cfg.projectId)}_${safe(cfg.branchId)}_ep${cfg.documentEpoch}_v1`;
}

export interface OfflineCollabHandle {
  dbName: string;
  persistence: IndexeddbPersistence | null;
  destroy: () => Promise<void>;
}

/**
 * Attaches Yjs IndexedDB offline persistence strictly isolated by user account,
 * workspace, project, branch, and document epoch so restored epochs or switched accounts
 * cannot overwrite or leak data across sessions.
 */
export function attachOfflineCollabPersistence(ydoc: Y.Doc, cfg: OfflineNamespaceConfig): OfflineCollabHandle {
  const dbName = buildCollabIndexedDbName(cfg);
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return {
      dbName,
      persistence: null,
      destroy: async () => undefined,
    };
  }
  const persistence = new IndexeddbPersistence(dbName, ydoc);
  return {
    dbName,
    persistence,
    destroy: async () => {
      await persistence.destroy();
    },
  };
}

export function canReplayOfflineQueueOnReconnect(params: {
  cachedAccountId: string;
  currentAccountId: string;
  cachedEpoch: number;
  serverEpoch: number;
  hasEditPermission: boolean;
}): { allowed: boolean; action: "sync" | "require_recovery_review" | "discard_unauthorized"; reason: string } {
  if (params.cachedAccountId !== params.currentAccountId) {
    return {
      allowed: false,
      action: "discard_unauthorized",
      reason: "Authenticated account changed while offline; isolated cache cannot be replayed under a different user.",
    };
  }
  if (!params.hasEditPermission) {
    return {
      allowed: false,
      action: "discard_unauthorized",
      reason: "Edit permission was revoked while offline; pending edits must be exported locally rather than pushed.",
    };
  }
  if (params.cachedEpoch !== params.serverEpoch) {
    return {
      allowed: false,
      action: "require_recovery_review",
      reason: `Document epoch changed (${params.cachedEpoch} -> ${params.serverEpoch}) during offline period. Review or export offline work instead of overwriting restored state.`,
    };
  }
  return {
    allowed: true,
    action: "sync",
    reason: "Offline updates validated for automatic CRDT merge.",
  };
}
