import type {
  CollaboratorCursor,
  CollaboratorPresence,
  ProjectRole,
} from "@/features/collaboration/types";
import type { Platform } from "@/types";

const COLLABORATOR_PALETTE = [
  "#3B82F6", // Blue
  "#8B5CF6", // Violet
  "#10B981", // Emerald
  "#F97316", // Orange
  "#EC4899", // Pink
  "#06B6D4", // Cyan
  "#EAB308", // Amber
] as const;

export function assignCollaboratorColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return COLLABORATOR_PALETTE[hash % COLLABORATOR_PALETTE.length]!;
}

/**
 * Converts client pointer coordinates inside the canvas artboard container into
 * zoom-normalized world coordinates so remote cursors align identically across screen resolutions.
 */
export function clientToWorldCoordinates(params: {
  clientX: number;
  clientY: number;
  artboardRectLeft: number;
  artboardRectTop: number;
  zoom: number;
}): { worldX: number; worldY: number } {
  const safeZoom = Math.max(0.1, params.zoom);
  return {
    worldX: Math.round(((params.clientX - params.artboardRectLeft) / safeZoom) * 10) / 10,
    worldY: Math.round(((params.clientY - params.artboardRectTop) / safeZoom) * 10) / 10,
  };
}

export class PresenceCoordinator {
  private collaborators = new Map<string, CollaboratorPresence>();
  private lastCursorBroadcastAt = 0;
  private readonly minCursorIntervalMs = 33; // ~30Hz cap

  public upsertLocalOrRemotePresence(input: {
    userId: string;
    sessionId: string;
    displayName: string;
    role: ProjectRole;
    activeScreenId: string;
    activePlatform: Platform;
    selectedComponentIds?: string[];
    isPresenting?: boolean;
  }): CollaboratorPresence {
    const existing = this.collaborators.get(input.sessionId);
    const initials = input.displayName
      .split(/\s+/)
      .map((s) => s[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "LG";

    const next: CollaboratorPresence = {
      userId: input.userId,
      sessionId: input.sessionId,
      displayName: input.displayName,
      avatarInitials: initials,
      color: assignCollaboratorColor(input.userId),
      role: input.role,
      activity: input.isPresenting ? "presenting" : existing?.activity ?? "online",
      activeScreenId: input.activeScreenId,
      activePlatform: input.activePlatform,
      selectedComponentIds: input.selectedComponentIds ?? existing?.selectedComponentIds ?? [],
      cursor: existing?.cursor ?? null,
      draggingComponentId: existing?.draggingComponentId ?? null,
      followingUserId: existing?.followingUserId ?? null,
      isPresenting: input.isPresenting ?? existing?.isPresenting ?? false,
      lastHeartbeatAt: Date.now(),
    };
    this.collaborators.set(input.sessionId, next);
    return next;
  }

  public updateCursorThrottled(sessionId: string, cursor: CollaboratorCursor, force = false): boolean {
    const now = Date.now();
    if (!force && now - this.lastCursorBroadcastAt < this.minCursorIntervalMs) {
      return false;
    }
    this.lastCursorBroadcastAt = now;
    const item = this.collaborators.get(sessionId);
    if (!item) return false;
    item.cursor = { ...cursor, updatedAt: now };
    item.activity = "editing";
    item.lastHeartbeatAt = now;
    return true;
  }

  public pruneIdleAndDisconnected(idleAfterMs = 60_000, removeAfterMs = 300_000): CollaboratorPresence[] {
    const now = Date.now();
    for (const [sid, col] of this.collaborators.entries()) {
      const elapsed = now - col.lastHeartbeatAt;
      if (elapsed > removeAfterMs) {
        this.collaborators.delete(sid);
      } else if (elapsed > idleAfterMs) {
        col.activity = "away";
      }
    }
    return Array.from(this.collaborators.values());
  }

  public getRemoteCollaborators(localSessionId: string): CollaboratorPresence[] {
    return Array.from(this.collaborators.values()).filter((c) => c.sessionId !== localSessionId);
  }

  public resolveFollowTargetViewport(followedUserId: string): {
    screenId: string;
    platform: Platform;
    selectedComponentIds: string[];
    isPresenting: boolean;
  } | null {
    const target = Array.from(this.collaborators.values()).find((c) => c.userId === followedUserId);
    if (!target || target.activity === "disconnected") return null;
    return {
      screenId: target.activeScreenId,
      platform: target.activePlatform,
      selectedComponentIds: target.selectedComponentIds,
      isPresenting: Boolean(target.isPresenting),
    };
  }
}
