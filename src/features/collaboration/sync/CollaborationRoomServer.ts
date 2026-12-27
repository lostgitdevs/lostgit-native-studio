import * as Y from "yjs";
import {
  applicationToCollaborativeDocument,
  collaborativeDocumentToApplication,
} from "@/features/collaboration/core/CollaborativeDocument";
import {
  checkCollaborationSeatEntitlement,
  hasProjectPermission,
} from "@/features/collaboration/permissions/CollaborationPermissions";
import type {
  ComponentLockRecord,
  ProjectRole,
} from "@/features/collaboration/types";
import type { AppSchema } from "@/types";
import { uid } from "@/utils/misc";

export interface AuthenticatedRoomSession {
  sessionId: string;
  userId: string;
  workspaceId: string;
  projectId: string;
  branchId: string;
  role: ProjectRole;
  documentEpoch: number;
  revoked: boolean;
  expiresAtMs: number;
}

export interface PersistedRoomUpdate {
  sequenceNumber: number;
  epoch: number;
  operationId: string;
  actorUserId: string;
  updateBytes: Uint8Array;
  createdAt: string;
}

export interface PersistedRoomSnapshot {
  epoch: number;
  sequenceNumber: number;
  snapshotBytes: Uint8Array;
  materializedApp: AppSchema;
  createdAt: string;
}

export interface RoomState {
  roomKey: string;
  workspaceId: string;
  projectId: string;
  branchId: string;
  documentEpoch: number;
  ydoc: Y.Doc;
  sequence: number;
  updates: PersistedRoomUpdate[];
  snapshots: PersistedRoomSnapshot[];
  sessions: Map<string, AuthenticatedRoomSession>;
  memberRoles: Map<string, ProjectRole>;
  locks: Map<string, ComponentLockRecord>;
}

/**
 * Authoritative Collaborative Document Server coordinator.
 * Enforces project authorization, session revocation, role downgrades, document epochs,
 * hard component locks with TTL expiry, durable update logs, and snapshot compaction.
 */
export class CollaborationRoomManager {
  private rooms = new Map<string, RoomState>();
  private durableStore = new Map<
    string,
    { epoch: number; snapshots: PersistedRoomSnapshot[]; updates: PersistedRoomUpdate[]; memberRoles: [string, ProjectRole][] }
  >();

  public buildRoomKey(workspaceId: string, projectId: string, branchId = "main"): string {
    return `${workspaceId}:${projectId}:${branchId}`;
  }

  public initOrGetRoom(params: {
    workspaceId: string;
    projectId: string;
    branchId?: string;
    initialApp: AppSchema;
    ownerUserId: string;
  }): RoomState {
    const branchId = params.branchId ?? "main";
    const key = this.buildRoomKey(params.workspaceId, params.projectId, branchId);
    const existing = this.rooms.get(key);
    if (existing) return existing;

    const ydoc = applicationToCollaborativeDocument(params.initialApp, new Y.Doc(), "system:init");
    const snapBytes = Y.encodeStateAsUpdate(ydoc);
    const room: RoomState = {
      roomKey: key,
      workspaceId: params.workspaceId,
      projectId: params.projectId,
      branchId,
      documentEpoch: 1,
      ydoc,
      sequence: 1,
      updates: [],
      snapshots: [
        {
          epoch: 1,
          sequenceNumber: 1,
          snapshotBytes: snapBytes,
          materializedApp: structuredClone(params.initialApp),
          createdAt: new Date().toISOString(),
        },
      ],
      sessions: new Map(),
      memberRoles: new Map([[params.ownerUserId, "owner"]]),
      locks: new Map(),
    };
    this.rooms.set(key, room);
    this.persistRoomMetadata(room);
    return room;
  }

  public setMemberRole(roomKey: string, userId: string, role: ProjectRole | null): void {
    const room = this.rooms.get(roomKey);
    if (!room) return;
    if (role === null) {
      room.memberRoles.delete(userId);
      // Immediately revoke active sessions & release any held locks when removed
      for (const s of room.sessions.values()) {
        if (s.userId === userId) s.revoked = true;
      }
      for (const [lkKey, lk] of room.locks.entries()) {
        if (lk.ownerUserId === userId) room.locks.delete(lkKey);
      }
    } else {
      room.memberRoles.set(userId, role);
      for (const s of room.sessions.values()) {
        if (s.userId === userId) {
          s.role = role;
          if (!hasProjectPermission(role, "edit")) {
            for (const [lkKey, lk] of room.locks.entries()) {
              if (lk.ownerUserId === userId) room.locks.delete(lkKey);
            }
          }
        }
      }
    }
    this.persistRoomMetadata(room);
  }

  public connectSession(params: {
    roomKey: string;
    userId: string;
    enforceEntitlement?: boolean;
  }): { ok: true; session: AuthenticatedRoomSession; stateVectorUpdate: Uint8Array } | { ok: false; reason: string; status: number } {
    const room = this.rooms.get(params.roomKey);
    if (!room) return { ok: false, reason: "Collaboration room not found.", status: 404 };

    const role = room.memberRoles.get(params.userId);
    if (!role) {
      return { ok: false, reason: "Access denied: user is not an authorized member of this project.", status: 403 };
    }

    if (params.enforceEntitlement && hasProjectPermission(role, "edit")) {
      const uniqueEditors = new Set<string>([params.userId]);
      for (const s of room.sessions.values()) {
        if (!s.revoked && hasProjectPermission(s.role, "edit")) uniqueEditors.add(s.userId);
      }
      const seatCheck = checkCollaborationSeatEntitlement(room.workspaceId, uniqueEditors.size);
      if (!seatCheck.allowed) {
        return { ok: false, reason: seatCheck.reason ?? "Collaboration seat limit exceeded.", status: 402 };
      }
    }

    const session: AuthenticatedRoomSession = {
      sessionId: uid("csess"),
      userId: params.userId,
      workspaceId: room.workspaceId,
      projectId: room.projectId,
      branchId: room.branchId,
      role,
      documentEpoch: room.documentEpoch,
      revoked: false,
      expiresAtMs: Date.now() + 3600 * 1000,
    };
    room.sessions.set(session.sessionId, session);

    return {
      ok: true,
      session,
      stateVectorUpdate: Y.encodeStateAsUpdate(room.ydoc),
    };
  }

  public applyAuthenticatedUpdate(params: {
    roomKey: string;
    sessionId: string;
    operationId: string;
    updateBytes: Uint8Array;
    targetComponentIds?: string[];
    clientEpoch: number;
  }): { ok: boolean; reason?: string; sequenceNumber?: number } {
    const room = this.rooms.get(params.roomKey);
    if (!room) return { ok: false, reason: "Unknown room." };

    const sess = room.sessions.get(params.sessionId);
    if (!sess || sess.revoked || sess.expiresAtMs <= Date.now()) {
      return { ok: false, reason: "Collaboration session expired or revoked." };
    }
    if (params.clientEpoch !== room.documentEpoch) {
      return { ok: false, reason: `Stale document epoch (${params.clientEpoch} != ${room.documentEpoch}). Resync required.` };
    }
    if (!hasProjectPermission(sess.role, "edit")) {
      return { ok: false, reason: `Role "${sess.role}" is read-only and cannot modify application content.` };
    }
    if (params.updateBytes.byteLength > 512 * 1024) {
      return { ok: false, reason: "Update payload exceeds 512 KB WebSocket safety cap." };
    }

    // Hard Lock Enforcement
    const now = Date.now();
    for (const cid of params.targetComponentIds ?? []) {
      const lock = room.locks.get(`component:${cid}`);
      if (lock && lock.lockType === "hard") {
        if (new Date(lock.expiresAt).getTime() <= now) {
          room.locks.delete(`component:${cid}`);
        } else if (lock.ownerUserId !== sess.userId) {
          return { ok: false, reason: `Component "${cid}" is hard-locked by ${lock.ownerName}.` };
        }
      }
    }

    // Idempotent operationId deduplication
    const currentUpdates = room.updates.filter((u) => u.epoch === room.documentEpoch);
    const dup = currentUpdates.find((u) => u.operationId === params.operationId);
    if (dup) {
      return { ok: true, sequenceNumber: dup.sequenceNumber };
    }

    Y.applyUpdate(room.ydoc, params.updateBytes, "remote:sync");
    room.sequence += 1;

    room.updates.push({
      sequenceNumber: room.sequence,
      epoch: room.documentEpoch,
      operationId: params.operationId,
      actorUserId: sess.userId,
      updateBytes: params.updateBytes,
      createdAt: new Date().toISOString(),
    });

    // Periodic Compaction Snapshot (every 50 updates)
    if (room.updates.length % 50 === 0) {
      this.compactRoomSnapshot(room);
    }

    this.persistRoomMetadata(room);
    return { ok: true, sequenceNumber: room.sequence };
  }

  public acquireComponentLock(params: {
    roomKey: string;
    sessionId: string;
    targetType: ComponentLockRecord["targetType"];
    targetId: string;
    lockType: "soft" | "hard";
    ownerName: string;
    ttlSeconds?: number;
  }): { ok: boolean; lock?: ComponentLockRecord; reason?: string } {
    const room = this.rooms.get(params.roomKey);
    const sess = room?.sessions.get(params.sessionId);
    if (!room || !sess || sess.revoked) return { ok: false, reason: "Invalid collaboration session." };
    if (params.lockType === "hard" && !hasProjectPermission(sess.role, "edit")) {
      return { ok: false, reason: "Viewers/commenters cannot acquire hard edit locks." };
    }

    const lkKey = `${params.targetType}:${params.targetId}`;
    const existing = room.locks.get(lkKey);
    const now = Date.now();
    if (existing && existing.lockType === "hard" && new Date(existing.expiresAt).getTime() > now && existing.ownerUserId !== sess.userId) {
      return { ok: false, reason: `Already locked by ${existing.ownerName}.` };
    }

    const lock: ComponentLockRecord = {
      id: uid("lck"),
      projectId: room.projectId,
      documentEpoch: room.documentEpoch,
      targetType: params.targetType,
      targetId: params.targetId,
      ownerUserId: sess.userId,
      ownerName: params.ownerName,
      sessionId: sess.sessionId,
      lockType: params.lockType,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + Math.max(15, params.ttlSeconds ?? 120) * 1000).toISOString(),
    };
    room.locks.set(lkKey, lock);
    return { ok: true, lock };
  }

  public releaseComponentLock(roomKey: string, userId: string, targetType: string, targetId: string, adminOverride = false): boolean {
    const room = this.rooms.get(roomKey);
    if (!room) return false;
    const lkKey = `${targetType}:${targetId}`;
    const existing = room.locks.get(lkKey);
    if (!existing) return true;
    if (existing.ownerUserId !== userId && !adminOverride) return false;
    room.locks.delete(lkKey);
    return true;
  }

  /**
   * Epoch transition for full version restore or destructive import:
   * saves a recovery snapshot, bumps documentEpoch, clears stale queued edits, and invalidates old client epochs.
   */
  public restoreDocumentWithNewEpoch(roomKey: string, restoredApp: AppSchema, actorUserId: string): { ok: boolean; newEpoch?: number; reason?: string } {
    const room = this.rooms.get(roomKey);
    if (!room) return { ok: false, reason: "Room not found." };
    const role = room.memberRoles.get(actorUserId);
    if (!hasProjectPermission(role, "edit")) {
      return { ok: false, reason: "Edit permission required to restore document epoch." };
    }

    this.compactRoomSnapshot(room);
    room.documentEpoch += 1;
    room.ydoc = applicationToCollaborativeDocument(restoredApp, new Y.Doc(), "system:epoch_restore");
    room.sequence += 1;
    room.locks.clear();
    room.snapshots.push({
      epoch: room.documentEpoch,
      sequenceNumber: room.sequence,
      snapshotBytes: Y.encodeStateAsUpdate(room.ydoc),
      materializedApp: structuredClone(restoredApp),
      createdAt: new Date().toISOString(),
    });
    for (const sess of room.sessions.values()) {
      sess.documentEpoch = room.documentEpoch;
    }
    this.persistRoomMetadata(room);
    return { ok: true, newEpoch: room.documentEpoch };
  }

  public compactRoomSnapshot(room: RoomState): PersistedRoomSnapshot {
    const materializedApp = collaborativeDocumentToApplication(room.ydoc);
    const snap: PersistedRoomSnapshot = {
      epoch: room.documentEpoch,
      sequenceNumber: room.sequence,
      snapshotBytes: Y.encodeStateAsUpdate(room.ydoc),
      materializedApp,
      createdAt: new Date().toISOString(),
    };
    room.snapshots.push(snap);
    return snap;
  }

  /**
   * Simulates full collaboration server restart recovery from durable snapshots + incremental updates.
   */
  public simulateServerRestartRecovery(roomKey: string): RoomState | null {
    const saved = this.durableStore.get(roomKey);
    if (!saved) return null;
    this.rooms.delete(roomKey);

    const [workspaceId, projectId, branchId] = roomKey.split(":") as [string, string, string];
    const latestSnap = saved.snapshots.filter((s) => s.epoch === saved.epoch).slice(-1)[0];
    const ydoc = new Y.Doc();
    if (latestSnap) Y.applyUpdate(ydoc, latestSnap.snapshotBytes, "system:init");
    const minSeq = latestSnap?.sequenceNumber ?? 0;
    const tailUpdates = saved.updates
      .filter((u) => u.epoch === saved.epoch && u.sequenceNumber > minSeq)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    for (const u of tailUpdates) {
      Y.applyUpdate(ydoc, u.updateBytes, "remote:sync");
    }

    const recovered: RoomState = {
      roomKey,
      workspaceId,
      projectId,
      branchId,
      documentEpoch: saved.epoch,
      ydoc,
      sequence: tailUpdates[tailUpdates.length - 1]?.sequenceNumber ?? minSeq,
      updates: [...saved.updates],
      snapshots: [...saved.snapshots],
      sessions: new Map(),
      memberRoles: new Map(saved.memberRoles),
      locks: new Map(),
    };
    this.rooms.set(roomKey, recovered);
    return recovered;
  }

  private persistRoomMetadata(room: RoomState): void {
    this.durableStore.set(room.roomKey, {
      epoch: room.documentEpoch,
      snapshots: [...room.snapshots],
      updates: [...room.updates],
      memberRoles: Array.from(room.memberRoles.entries()),
    });
  }
}

export const sharedCollaborationRooms = new CollaborationRoomManager();
