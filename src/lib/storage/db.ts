import Dexie, { type Table } from "dexie";
import type { AppSchema } from "@/types";
import type { PendingSyncOperation, SyncMetadata } from "@/types/cloud";
import { uid } from "@/utils/misc";

export interface AutosavedDraft {
  projectId: string;
  app: AppSchema;
  updatedAt: string;
}

export interface LocalAsset {
  id: string;
  name: string;
  kind: "Image" | "Vector" | "Icon";
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  dataUrl: string;
  createdAt: string;
}

class LostGitStudioDB extends Dexie {
  autosaves!: Table<AutosavedDraft, string>;
  assets!: Table<LocalAsset, string>;
  syncMeta!: Table<SyncMetadata, string>;
  syncQueue!: Table<PendingSyncOperation, string>;

  constructor() {
    super("lostgit_studio_db");
    this.version(1).stores({
      autosaves: "projectId, updatedAt",
      assets: "id, name, kind, createdAt",
    });
    this.version(2).stores({
      autosaves: "projectId, updatedAt",
      assets: "id, name, kind, createdAt",
      syncMeta: "localProjectId, remoteProjectId, accountId, state",
      syncQueue: "operationId, projectId, accountId, nextAttemptAt",
    });
  }
}

const hasIndexedDb = typeof window !== "undefined" && typeof window.indexedDB !== "undefined";

export const studioDb = hasIndexedDb ? new LostGitStudioDB() : null;

export async function saveAutosave(projectId: string, app: AppSchema): Promise<void> {
  if (!studioDb) return;
  try {
    await studioDb.autosaves.put({
      projectId,
      app: structuredClone(app),
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // IndexedDB may be disabled in private browsing or test environments.
  }
}

export async function loadAutosave(projectId: string): Promise<AutosavedDraft | undefined> {
  if (!studioDb) return undefined;
  return studioDb.autosaves.get(projectId);
}

export async function clearAutosave(projectId: string): Promise<void> {
  if (!studioDb) return;
  await studioDb.autosaves.delete(projectId);
}

function makeSvgDataUrl(label: string, bg: string, fg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280"><rect width="400" height="280" rx="18" fill="${bg}"/><circle cx="200" cy="116" r="38" fill="${fg}" fill-opacity="0.22"/><text x="200" y="192" text-anchor="middle" fill="${fg}" font-family="system-ui,sans-serif" font-size="18" font-weight="600">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function listLocalAssets(): Promise<LocalAsset[]> {
  if (!studioDb) return [];
  const existing = await studioDb.assets.orderBy("createdAt").reverse().toArray();
  if (existing.length > 0) return existing;

  const seeded: LocalAsset[] = [
    {
      id: "ast_seed_1",
      name: "wool-overshirt.svg",
      kind: "Image",
      mimeType: "image/svg+xml",
      sizeBytes: 420,
      width: 400,
      height: 280,
      dataUrl: makeSvgDataUrl("Wool Overshirt", "#1e1b4b", "#c4b5fd"),
      createdAt: "2026-12-20T10:00:00Z",
    },
    {
      id: "ast_seed_2",
      name: "merino-beanie.svg",
      kind: "Image",
      mimeType: "image/svg+xml",
      sizeBytes: 410,
      width: 400,
      height: 280,
      dataUrl: makeSvgDataUrl("Merino Beanie", "#0f172a", "#93c5fd"),
      createdAt: "2026-12-21T10:00:00Z",
    },
    {
      id: "ast_seed_3",
      name: "canvas-tote.svg",
      kind: "Image",
      mimeType: "image/svg+xml",
      sizeBytes: 405,
      width: 400,
      height: 280,
      dataUrl: makeSvgDataUrl("Canvas Tote", "#14532d", "#86efac"),
      createdAt: "2026-12-22T10:00:00Z",
    },
  ];
  await studioDb.assets.bulkPut(seeded);
  return seeded;
}

export async function saveLocalAssetFile(file: File): Promise<LocalAsset> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read asset"));
    reader.readAsDataURL(file);
  });

  const dims = await new Promise<{ w: number; h: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 400, h: img.naturalHeight || 400 });
    img.onerror = () => resolve({ w: 400, h: 400 });
    img.src = dataUrl;
  });

  const asset: LocalAsset = {
    id: uid("ast"),
    name: file.name,
    kind: file.type.includes("svg") ? "Vector" : "Image",
    mimeType: file.type || "image/png",
    sizeBytes: file.size,
    width: dims.w,
    height: dims.h,
    dataUrl,
    createdAt: new Date().toISOString(),
  };

  if (studioDb) {
    await studioDb.assets.put(asset);
  }
  return asset;
}

export async function deleteLocalAsset(id: string): Promise<void> {
  if (!studioDb) return;
  await studioDb.assets.delete(id);
}
