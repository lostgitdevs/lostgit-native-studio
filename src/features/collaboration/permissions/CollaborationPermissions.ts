import { sha256Hex } from "@/features/builds/services/hash";
import { sharedCommercialEngine } from "@/features/billing/engine/commercialEngine";
import type { ProjectRole, ProjectShareLinkRecord } from "@/features/collaboration/types";
import { uid } from "@/utils/misc";

export type CollaborationPermissionAction =
  | "view"
  | "preview"
  | "comment"
  | "edit"
  | "modify_workflows"
  | "generate_ai"
  | "create_branch"
  | "approve_merge"
  | "download_source"
  | "submit_build"
  | "manage_members"
  | "delete_project";

const ROLE_MATRIX: Record<ProjectRole, Set<CollaborationPermissionAction>> = {
  owner: new Set([
    "view", "preview", "comment", "edit", "modify_workflows", "generate_ai",
    "create_branch", "approve_merge", "download_source", "submit_build", "manage_members", "delete_project",
  ]),
  admin: new Set([
    "view", "preview", "comment", "edit", "modify_workflows", "generate_ai",
    "create_branch", "approve_merge", "download_source", "submit_build", "manage_members",
  ]),
  editor: new Set([
    "view", "preview", "comment", "edit", "modify_workflows", "generate_ai", "create_branch",
  ]),
  commenter: new Set(["view", "preview", "comment"]),
  viewer: new Set(["view", "preview"]),
  guest: new Set(["view", "preview", "comment"]),
};

export function hasProjectPermission(role: ProjectRole | null | undefined, action: CollaborationPermissionAction): boolean {
  if (!role) return false;
  return ROLE_MATRIX[role]?.has(action) ?? false;
}

export function checkCollaborationSeatEntitlement(
  workspaceId: string,
  activeUniqueEditorsCount: number,
): { allowed: boolean; maxEditors: number; collaborationEnabled: boolean; reason?: string } {
  const ent = sharedCommercialEngine.getWorkspaceEntitlements(workspaceId);
  const collaborationEnabled = ent["collaboration.enabled"];
  const maxEditors = ent["collaboration.max_editors"];
  if (!collaborationEnabled && activeUniqueEditorsCount > 1) {
    return {
      allowed: false,
      maxEditors,
      collaborationEnabled,
      reason: `Current plan allows ${maxEditors} simultaneous editor(s). Upgrade to Pro or Business for multiplayer editing.`,
    };
  }
  if (activeUniqueEditorsCount > maxEditors) {
    return {
      allowed: false,
      maxEditors,
      collaborationEnabled,
      reason: `Active simultaneous editors (${activeUniqueEditorsCount}) exceeds workspace plan limit (${maxEditors}).`,
    };
  }
  return { allowed: true, maxEditors, collaborationEnabled };
}

export function createProjectShareLink(params: {
  projectId: string;
  accessRole: Exclude<ProjectRole, "owner" | "admin">;
  createdBy: string;
  ttlHours?: number;
  canDownloadSource?: boolean;
  canComment?: boolean;
}): { record: ProjectShareLinkRecord; rawToken: string } {
  const rawToken = `${uid("prjshr")}_${sha256Hex(`${params.projectId}:${Date.now()}:${Math.random()}`).slice(0, 24)}`;
  const tokenDigest = sha256Hex(rawToken);
  const now = Date.now();
  const expiresAt = new Date(now + Math.max(1, Math.min(720, params.ttlHours ?? 72)) * 3600 * 1000).toISOString();

  return {
    rawToken,
    record: {
      id: uid("shl"),
      projectId: params.projectId,
      accessRole: params.accessRole,
      tokenDigest,
      createdBy: params.createdBy,
      expiresAt,
      revokedAt: null,
      canDownloadSource: Boolean(params.canDownloadSource),
      canComment: params.canComment ?? params.accessRole !== "viewer",
      createdAt: new Date(now).toISOString(),
    },
  };
}

export function verifyProjectShareToken(
  links: ProjectShareLinkRecord[],
  rawToken: string,
): { ok: true; link: ProjectShareLinkRecord } | { ok: false; reason: string } {
  const digest = sha256Hex(rawToken);
  const found = links.find((l) => l.tokenDigest === digest);
  if (!found) return { ok: false, reason: "Invalid share link." };
  if (found.revokedAt) return { ok: false, reason: "Share link has been revoked." };
  if (new Date(found.expiresAt).getTime() <= Date.now()) return { ok: false, reason: "Share link expired." };
  return { ok: true, link: found };
}
