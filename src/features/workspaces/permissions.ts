import type { Permission, WorkspaceRole } from "@/types/cloud";

const ROLE_PERMISSIONS: Record<WorkspaceRole, Set<Permission>> = {
  owner: new Set<Permission>([
    "workspace.view",
    "workspace.edit",
    "workspace.delete",
    "workspace.transfer_ownership",
    "members.invite",
    "members.manage",
    "project.view",
    "project.preview",
    "project.create",
    "project.edit",
    "project.duplicate",
    "project.export",
    "project.delete",
    "version.create",
    "version.restore",
    "asset.upload",
    "asset.delete",
    "activity.view",
  ]),
  admin: new Set<Permission>([
    "workspace.view",
    "workspace.edit",
    "members.invite",
    "members.manage",
    "project.view",
    "project.preview",
    "project.create",
    "project.edit",
    "project.duplicate",
    "project.export",
    "project.delete",
    "version.create",
    "version.restore",
    "asset.upload",
    "asset.delete",
    "activity.view",
  ]),
  editor: new Set<Permission>([
    "workspace.view",
    "project.view",
    "project.preview",
    "project.create",
    "project.edit",
    "project.duplicate",
    "project.export",
    "version.create",
    "version.restore",
    "asset.upload",
    "activity.view",
  ]),
  viewer: new Set<Permission>([
    "workspace.view",
    "project.view",
    "project.preview",
  ]),
};

export function hasPermission(role: WorkspaceRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function canAssignRole(
  actorRole: WorkspaceRole | null | undefined,
  targetRole: Exclude<WorkspaceRole, "owner">,
): boolean {
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return targetRole === "editor" || targetRole === "viewer";
  return false;
}

export function canManageMember(
  actorRole: WorkspaceRole | null | undefined,
  memberRole: WorkspaceRole,
  isSelf: boolean,
): boolean {
  if (!actorRole) return false;
  if (isSelf) return memberRole !== "owner"; // Non-owners can leave; owners must transfer first
  if (memberRole === "owner") return false;
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return memberRole === "editor" || memberRole === "viewer";
  return false;
}
