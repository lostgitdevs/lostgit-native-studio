"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { team as seedTeam } from "@/data/team";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasPermission } from "@/features/workspaces/permissions";
import { fetchUserWorkspaces, updateWorkspaceSettings } from "@/features/workspaces/service";
import { useWorkspaceMembers } from "@/hooks/cloud/useCloudData";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { useSession } from "@/stores/session-store";

export default function SettingsOrganizationPage() {
  const { user, cloudConfigured } = useAuth();
  const { workspace, update } = useSession();
  const { activeWorkspaceId, setWorkspaces, getActiveWorkspace, getActiveRole } = useCloudWorkspaceStore();
  const activeWs = getActiveWorkspace();
  const role = getActiveRole();
  const membersQuery = useWorkspaceMembers(activeWorkspaceId);

  const [orgName, setOrgName] = useState(activeWs?.name ?? workspace);
  const [description, setDescription] = useState(activeWs?.description ?? "");

  useEffect(() => {
    if (activeWs) {
      setOrgName(activeWs.name);
      setDescription(activeWs.description);
    }
  }, [activeWs]);

  const canEditWs = hasPermission(role, "workspace.edit");
  const members = cloudConfigured && user ? (membersQuery.data ?? []) : null;

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    update({ workspace: orgName });
    if (cloudConfigured && user && activeWorkspaceId) {
      try {
        await updateWorkspaceSettings(activeWorkspaceId, { name: orgName, description });
        const list = await fetchUserWorkspaces(user.id);
        setWorkspaces(list, activeWorkspaceId);
        toast.success("Workspace updated in PostgreSQL");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not update workspace.");
      }
    } else {
      toast.success("Workspace updated locally");
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Organization & Workspace</h1>
        <p className="text-sm text-muted-foreground">Workspace metadata, description, and role permissions overview.</p>
      </div>

      <form onSubmit={(e) => void handleUpdate(e)} className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs">Workspace name</Label>
          <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} disabled={!canEditWs} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Description</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canEditWs} />
        </div>
        <Button type="submit" size="sm" disabled={!canEditWs}>
          Update workspace
        </Button>
      </form>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
        <div className="eyebrow">Members & Roles ({members ? members.length : seedTeam.length})</div>
        <div className="divide-y divide-border">
          {members
            ? members.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium">{m.displayName}</div>
                    <div className="text-muted-foreground font-mono">@{m.email}</div>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">{m.role}</Badge>
                </div>
              ))
            : seedTeam.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium">{m.name}</div>
                    <div className="text-muted-foreground">{m.email}</div>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">{m.role}</Badge>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
}
