"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Copy, Shield, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { team as seedTeam } from "@/data/team";
import { useAuth } from "@/features/auth/AuthProvider";
import { canAssignRole, canManageMember, hasPermission } from "@/features/workspaces/permissions";
import {
  acceptInvitationToken,
  createWorkspaceInvitation,
  removeWorkspaceMember,
  revokeWorkspaceInvitation,
  transferWorkspaceOwnership,
  updateMemberRole,
} from "@/features/workspaces/service";
import { useWorkspaceInvitations, useWorkspaceMembers } from "@/hooks/cloud/useCloudData";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import type { WorkspaceRole } from "@/types/cloud";
import { initials } from "@/utils/misc";

function TeamContent() {
  const params = useSearchParams();
  const { user, cloudConfigured, refreshAccountContext } = useAuth();
  const { activeWorkspaceId, getActiveWorkspace, getActiveRole } = useCloudWorkspaceStore();
  const activeWs = getActiveWorkspace();
  const actorRole = getActiveRole();

  const membersQuery = useWorkspaceMembers(activeWorkspaceId);
  const invitesQuery = useWorkspaceInvitations(activeWorkspaceId);

  const [demoMembers, setDemoMembers] = useState(seedTeam);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, "owner">>("editor");
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const inviteTokenParam = params?.get("invite");

  useEffect(() => {
    if (cloudConfigured && user && inviteTokenParam) {
      void acceptInvitationToken(inviteTokenParam)
        .then(async () => {
          toast.success("Workspace invitation accepted!");
          await refreshAccountContext();
        })
        .catch((err) => toast.error(err instanceof Error ? err.message : "Could not accept invitation."));
    }
  }, [cloudConfigured, user, inviteTokenParam, refreshAccountContext]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes("@")) return;

    if (!cloudConfigured || !user || !activeWorkspaceId) {
      setDemoMembers([
        ...demoMembers,
        {
          id: `u_${demoMembers.length + 1}`,
          name: inviteEmail.split("@")[0] ?? "Member",
          email: inviteEmail,
          role: inviteRole === "admin" ? "Admin" : inviteRole === "viewer" ? "Viewer" : "Editor",
          hue: 200,
        },
      ]);
      setInviteEmail("");
      toast.success("Collaborator added (offline workspace demo)");
      return;
    }

    try {
      const res = await createWorkspaceInvitation({
        workspaceId: activeWorkspaceId,
        actorUserId: user.id,
        actorRole,
        email: inviteEmail,
        role: inviteRole,
      });
      setInviteEmail("");
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setLastInviteLink(`${origin}${res.invitation.invitePath ?? ""}`);
      void invitesQuery.refetch();
      toast.success(
        res.emailDelivered
          ? `Invitation email sent to ${res.invitation.invitedEmail}`
          : "Single-use invitation link created (configure Resend to deliver emails automatically).",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invitation failed.");
    }
  };

  const canInvite = hasPermission(actorRole, "members.invite");
  const cloudMembers = membersQuery.data ?? [];
  const cloudInvites = invitesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team & Access Control</h1>
          <p className="text-sm text-muted-foreground">
            {activeWs
              ? `Workspace: ${activeWs.name} (${activeWs.workspaceType}) · Your role: ${actorRole}`
              : "Manage collaborators, single-use workspace invitations, and RBAC permissions."}
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 text-xs font-mono capitalize">
          <Shield className="h-3.5 w-3.5 text-primary" /> {actorRole}
        </Badge>
      </div>

      {canInvite ? (
        <form onSubmit={(e) => void handleInvite(e)} className="flex flex-wrap gap-2 max-w-xl">
          <Input
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="colleague@company.com"
            type="email"
            className="flex-1 min-w-[220px]"
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as Exclude<WorkspaceRole, "owner">)}
            aria-label="Member role"
            className="h-9 rounded-md border border-border bg-background px-2.5 text-xs"
          >
            {canAssignRole(actorRole, "admin") && <option value="admin">Admin</option>}
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <Button type="submit" className="gap-2 shrink-0">
            <UserPlus className="h-4 w-4" /> Invite
          </Button>
        </form>
      ) : (
        <div className="rounded-lg border border-border bg-subtle px-3 py-2 text-xs text-muted-foreground">
          Your current role (<span className="font-mono">{actorRole}</span>) has read-only access to team membership.
        </div>
      )}

      {lastInviteLink && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex items-center justify-between gap-3 text-xs">
          <span className="truncate font-mono">{lastInviteLink}</span>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px] gap-1 shrink-0"
            onClick={() => {
              void navigator.clipboard.writeText(lastInviteLink);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            Copy invite link
          </Button>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {cloudConfigured && user && activeWorkspaceId ? (
          cloudMembers.map((m) => {
            const isSelf = m.userId === user.id;
            const manageable = canManageMember(actorRole, m.role, isSelf);
            return (
              <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="h-9 w-9 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center">
                    {initials(m.displayName)}
                  </span>
                  <div>
                    <div className="text-sm font-medium">
                      {m.displayName} {isSelf && <span className="text-[11px] text-muted-foreground">(you)</span>}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">@{m.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {manageable && !isSelf && m.role !== "owner" ? (
                    <select
                      value={m.role}
                      onChange={(e) => {
                        const newRole = e.target.value as Exclude<WorkspaceRole, "owner">;
                        void updateMemberRole({ actorRole, member: m, newRole })
                          .then(() => {
                            toast.success("Member role updated");
                            void membersQuery.refetch();
                          })
                          .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"));
                      }}
                      className="h-8 rounded-md border border-border bg-background px-2 text-xs font-mono"
                    >
                      {canAssignRole(actorRole, "admin") && <option value="admin">admin</option>}
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                  ) : (
                    <Badge variant="outline" className="text-xs font-mono">{m.role}</Badge>
                  )}
                  {actorRole === "owner" && activeWs?.workspaceType === "team" && !isSelf && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[11px]"
                      onClick={() => {
                        if (!activeWorkspaceId) return;
                        void transferWorkspaceOwnership(activeWorkspaceId, m.userId)
                          .then(async () => {
                            toast.success(`Transferred workspace ownership to ${m.displayName}`);
                            await refreshAccountContext();
                            void membersQuery.refetch();
                          })
                          .catch((err) => toast.error(err instanceof Error ? err.message : "Transfer failed"));
                      }}
                    >
                      Make owner
                    </Button>
                  )}
                  {manageable && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${m.displayName}`}
                      onClick={() => {
                        void removeWorkspaceMember({ actorRole, actorUserId: user.id, member: m })
                          .then(() => {
                            toast.success(isSelf ? "Left workspace" : "Member removed");
                            void membersQuery.refetch();
                          })
                          .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"));
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          demoMembers.map((m) => (
            <div key={m.id} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="h-9 w-9 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center">
                  {initials(m.name)}
                </span>
                <div>
                  <div className="text-sm font-medium">{m.name}</div>
                  <div className="text-xs text-muted-foreground">{m.email}</div>
                </div>
              </div>
              <Badge variant="outline" className="text-xs font-mono">{m.role}</Badge>
            </div>
          ))
        )}
      </div>

      {cloudConfigured && cloudInvites.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Pending & Recent Invitations</h2>
          <div className="rounded-2xl border border-border bg-card divide-y divide-border">
            {cloudInvites.map((inv) => (
              <div key={inv.id} className="p-3.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-medium">{inv.invitedEmail}</div>
                  <div className="text-muted-foreground font-mono">
                    {inv.role} · {inv.status} · expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </div>
                </div>
                {inv.status === "pending" && canInvite && activeWorkspaceId && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px]"
                    onClick={() => {
                      void revokeWorkspaceInvitation(activeWorkspaceId, inv.id).then(() => {
                        toast.info("Invitation revoked");
                        void invitesQuery.refetch();
                      });
                    }}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardTeamPage() {
  return (
    <Suspense fallback={null}>
      <TeamContent />
    </Suspense>
  );
}
