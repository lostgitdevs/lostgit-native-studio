import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { mapSupabaseError, CloudError } from "@/lib/supabase/errors";
import { canAssignRole, canManageMember } from "@/features/workspaces/permissions";
import type {
  ActivityLogEntry,
  CloudNotification,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceUsage,
} from "@/types/cloud";

export async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function fetchUserWorkspaces(userId: string): Promise<Workspace[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const { data, error } = await client
    .from("workspace_members")
    .select("role, status, workspace:workspaces!inner(id, name, slug, description, logo_path, workspace_type, created_by, status, created_at, updated_at, deleted_at)")
    .eq("user_id", userId)
    .eq("status", "active");

  if (error) throw mapSupabaseError(error, "Unable to load workspaces.");

  return (data ?? [])
    .map((row) => {
      const ws = Array.isArray(row.workspace) ? row.workspace[0] : row.workspace;
      if (!ws || ws.status !== "active" || ws.deleted_at) return null;
      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        description: ws.description,
        logoPath: ws.logo_path,
        workspaceType: ws.workspace_type as "personal" | "team",
        createdBy: ws.created_by,
        status: ws.status as "active" | "deleted",
        role: row.role as WorkspaceRole,
        createdAt: ws.created_at,
        updatedAt: ws.updated_at,
      } satisfies Workspace;
    })
    .filter((w): w is Workspace => Boolean(w));
}

export async function createTeamWorkspace(name: string, description = ""): Promise<Workspace> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");

  const { data, error } = await client.rpc("create_workspace_with_owner", {
    p_name: name.trim(),
    p_workspace_type: "team",
    p_description: description.trim(),
  });
  if (error || !data) throw mapSupabaseError(error, "Could not create team workspace.");

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description,
    logoPath: data.logo_path,
    workspaceType: data.workspace_type,
    createdBy: data.created_by,
    status: data.status,
    role: "owner",
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function updateWorkspaceSettings(workspaceId: string, patch: { name?: string; description?: string }) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");

  const { error } = await client
    .from("workspaces")
    .update({
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
    })
    .eq("id", workspaceId);

  if (error) throw mapSupabaseError(error, "Could not update workspace settings.");
}

export async function fetchWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const { data: members, error } = await client
    .from("workspace_members")
    .select("id, workspace_id, user_id, role, status, joined_at")
    .eq("workspace_id", workspaceId)
    .order("joined_at", { ascending: true });

  if (error) throw mapSupabaseError(error, "Unable to fetch workspace members.");

  const userIds = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = userIds.length
    ? await client.from("profiles").select("user_id, full_name, display_name, avatar_path, username").in("user_id", userIds)
    : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));

  return (members ?? []).map((m) => {
    const p = profileMap.get(m.user_id);
    return {
      id: m.id,
      workspaceId: m.workspace_id,
      userId: m.user_id,
      email: p?.username ?? m.user_id.slice(0, 8),
      fullName: p?.full_name || p?.display_name || "Workspace Member",
      displayName: p?.display_name || p?.full_name || "Member",
      avatarPath: p?.avatar_path ?? null,
      role: m.role as WorkspaceRole,
      status: m.status as "active" | "suspended",
      joinedAt: m.joined_at,
    };
  });
}

export async function fetchWorkspaceInvitations(workspaceId: string): Promise<WorkspaceInvitation[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const { data, error } = await client
    .from("workspace_invitations")
    .select("id, workspace_id, invited_email, role, status, expires_at, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) throw mapSupabaseError(error, "Unable to load invitations.");
  return (data ?? []).map((inv) => ({
    id: inv.id,
    workspaceId: inv.workspace_id,
    invitedEmail: inv.invited_email,
    role: inv.role as WorkspaceInvitation["role"],
    status: inv.status as WorkspaceInvitation["status"],
    expiresAt: inv.expires_at,
    createdAt: inv.created_at,
  }));
}

export async function createWorkspaceInvitation(params: {
  workspaceId: string;
  actorUserId: string;
  actorRole: WorkspaceRole;
  email: string;
  role: Exclude<WorkspaceRole, "owner">;
}): Promise<{ invitation: WorkspaceInvitation; rawToken: string; emailDelivered: boolean }> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");
  if (!canAssignRole(params.actorRole, params.role)) {
    throw new CloudError("WORKSPACE_ACCESS_DENIED", "You are not permitted to assign this role.");
  }

  // Try Edge Function first (handles transactional email when RESEND_API_KEY is set), else write hashed invite directly under RLS
  const fnRes = await client.functions.invoke<{
    ok: boolean;
    invitation: {
      id: string;
      invited_email: string;
      role: WorkspaceInvitation["role"];
      status: WorkspaceInvitation["status"];
      expires_at: string;
      created_at: string;
    };
    emailDelivered: boolean;
    invitePath: string;
  }>("workspace-invitations", {
    body: {
      action: "send",
      workspaceId: params.workspaceId,
      email: params.email.trim().toLowerCase(),
      role: params.role,
    },
  });

  if (!fnRes.error && fnRes.data?.ok && fnRes.data.invitation) {
    const tokenMatch = fnRes.data.invitePath.split("invite=")[1] ?? "";
    return {
      invitation: {
        id: fnRes.data.invitation.id,
        workspaceId: params.workspaceId,
        invitedEmail: fnRes.data.invitation.invited_email,
        role: fnRes.data.invitation.role,
        status: fnRes.data.invitation.status,
        expiresAt: fnRes.data.invitation.expires_at,
        createdAt: fnRes.data.invitation.created_at,
        invitePath: fnRes.data.invitePath,
      },
      rawToken: decodeURIComponent(tokenMatch),
      emailDelivered: fnRes.data.emailDelivered,
    };
  }

  const rawToken = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await client
    .from("workspace_invitations")
    .insert({
      workspace_id: params.workspaceId,
      invited_email: params.email.trim().toLowerCase(),
      role: params.role,
      token_hash: tokenHash,
      invited_by: params.actorUserId,
      status: "pending",
      expires_at: expiresAt,
    })
    .select("id, workspace_id, invited_email, role, status, expires_at, created_at")
    .single();

  if (error || !data) throw mapSupabaseError(error, "Could not create workspace invitation.");

  return {
    invitation: {
      id: data.id,
      workspaceId: data.workspace_id,
      invitedEmail: data.invited_email,
      role: data.role as WorkspaceInvitation["role"],
      status: data.status as WorkspaceInvitation["status"],
      expiresAt: data.expires_at,
      createdAt: data.created_at,
      invitePath: `/dashboard/team?invite=${encodeURIComponent(rawToken)}`,
    },
    rawToken,
    emailDelivered: false,
  };
}

export async function revokeWorkspaceInvitation(workspaceId: string, invitationId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");

  const { error } = await client
    .from("workspace_invitations")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("id", invitationId)
    .eq("workspace_id", workspaceId);

  if (error) throw mapSupabaseError(error, "Could not revoke invitation.");
}

export async function acceptInvitationToken(rawToken: string): Promise<string> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");

  const tokenHash = await sha256Hex(rawToken.trim());
  const { data, error } = await client.rpc("accept_workspace_invitation", { p_token_hash: tokenHash });
  if (error) throw mapSupabaseError(error, "Invitation redemption failed.");

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.status !== "ok" || !row.workspace_id) {
    throw new CloudError(
      (row?.code as CloudError["code"]) ?? "INVITATION_INVALID",
      "Invitation is invalid, expired, revoked, or belongs to a different verified email.",
    );
  }
  return row.workspace_id;
}

export async function updateMemberRole(params: {
  actorRole: WorkspaceRole;
  member: WorkspaceMember;
  newRole: Exclude<WorkspaceRole, "owner">;
}) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");
  if (!canManageMember(params.actorRole, params.member.role, false) || !canAssignRole(params.actorRole, params.newRole)) {
    throw new CloudError("WORKSPACE_ACCESS_DENIED", "You do not have permission to change this member's role.");
  }

  const { error } = await client
    .from("workspace_members")
    .update({ role: params.newRole })
    .eq("id", params.member.id);

  if (error) throw mapSupabaseError(error, "Unable to update member role.");
}

export async function removeWorkspaceMember(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  member: WorkspaceMember;
}) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");
  if (!canManageMember(params.actorRole, params.member.role, params.member.userId === params.actorUserId)) {
    throw new CloudError("WORKSPACE_ACCESS_DENIED", "Owners cannot be removed without transferring ownership first.");
  }

  const { error } = await client.from("workspace_members").delete().eq("id", params.member.id);
  if (error) throw mapSupabaseError(error, "Unable to remove workspace member.");
}

export async function transferWorkspaceOwnership(workspaceId: string, newOwnerUserId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase is not configured.");
  const { data, error } = await client.rpc("transfer_workspace_ownership", {
    p_workspace_id: workspaceId,
    p_new_owner_user_id: newOwnerUserId,
  });
  if (error) throw mapSupabaseError(error, "Ownership transfer failed.");
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.status !== "ok") {
    throw new CloudError("WORKSPACE_ACCESS_DENIED", "Ownership transfer denied.");
  }
}

export async function fetchNotifications(userId: string): Promise<CloudNotification[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const { data, error } = await client
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw mapSupabaseError(error, "Unable to fetch notifications.");
  return (data ?? []).map((n) => ({
    id: n.id,
    userId: n.user_id,
    workspaceId: n.workspace_id,
    type: n.type,
    title: n.title,
    message: n.message,
    metadata: (n.metadata as Record<string, unknown>) ?? {},
    readAt: n.read_at,
    createdAt: n.created_at,
  }));
}

export async function markNotificationRead(id: string) {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  await client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
}

export async function markAllNotificationsRead(userId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  await client
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
}

export async function fetchWorkspaceActivity(workspaceId: string): Promise<ActivityLogEntry[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const { data, error } = await client
    .from("activity_logs")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) throw mapSupabaseError(error, "Unable to fetch activity log.");
  return (data ?? []).map((row) => ({
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    actorUserId: row.actor_user_id,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: row.created_at,
  }));
}

export async function fetchWorkspaceUsage(workspaceId: string): Promise<WorkspaceUsage | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;

  const { data, error } = await client
    .from("workspace_usage")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    workspaceId: data.workspace_id,
    projectCount: data.project_count,
    archivedCount: 0,
    storageBytes: data.storage_bytes,
    activeMemberCount: data.active_member_count,
    updatedAt: data.updated_at,
  };
}
