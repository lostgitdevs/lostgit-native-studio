"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { History, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/AuthProvider";
import { studioSyncEngine } from "@/features/sync/studioSyncClient";
import { createProjectVersion, restoreCloudProjectVersion } from "@/features/versions/service";
import { useProjectVersions } from "@/hooks/cloud/useCloudData";
import { useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";
import { timeAgo } from "@/utils/misc";

export default function StudioHistoryPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "";
  const { user, cloudConfigured } = useAuth();
  const project = useProjectsStore((s) => s.projects.find((p) => p.id === projectId));
  const updateProjectApp = useProjectsStore((s) => s.updateProjectApp);
  const app = useEditorStore((s) => s.app);
  const loadProject = useEditorStore((s) => s.loadProject);
  const versionsQuery = useProjectVersions(projectId);

  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const list = versionsQuery.data ?? [];
  const syncMeta = studioSyncEngine.getState(projectId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const doc = app ?? project?.app;
    if (!doc) return;
    setBusy(true);
    try {
      await createProjectVersion({
        projectId,
        revision: syncMeta?.lastConfirmedRevision ?? 1,
        title: label.trim() || "Manual checkpoint",
        snapshot: doc,
        versionType: "manual",
        userId: user?.id,
        authorName: user?.email ?? undefined,
      });
      setLabel("");
      await versionsQuery.refetch();
      toast.success(cloudConfigured && user ? "Saved immutable cloud snapshot" : "Saved local schema snapshot");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save snapshot.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Version History</h1>
        <p className="text-sm text-muted-foreground">
          {cloudConfigured && user
            ? "Immutable PostgreSQL project_versions snapshots with automatic pre-restore recovery checkpoints."
            : "Save named schema snapshots locally and restore previous states."}
        </p>
      </div>

      <form onSubmit={(e) => void handleCreate(e)} className="flex gap-2 max-w-md">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Snapshot title..." />
        <Button type="submit" disabled={busy} className="gap-1.5 shrink-0">
          <Plus className="h-4 w-4" /> Save snapshot
        </Button>
      </form>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No snapshots saved yet. Click Save snapshot or press Ctrl/Cmd + S in the studio.
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card divide-y divide-border">
          {list.map((v, idx) => (
            <div key={v.id} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <History className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-sm font-medium flex items-center gap-2">
                    <span>{v.title}</span>
                    <Badge variant="outline" className="text-[10px] font-mono">rev {v.revision}</Badge>
                    <Badge variant="outline" className="text-[10px] font-mono">{v.versionType}</Badge>
                    {idx === 0 && <Badge className="text-[10px] font-mono">Latest</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {v.authorName ?? v.createdBy.slice(0, 8)} · {v.snapshot.screens.length} screens · {timeAgo(v.createdAt)}
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs"
                onClick={() => {
                  void restoreCloudProjectVersion({
                    projectId,
                    versionId: v.id,
                    expectedRevision: syncMeta?.lastConfirmedRevision ?? 1,
                  })
                    .then(async (res) => {
                      updateProjectApp(projectId, v.snapshot);
                      loadProject(projectId, v.snapshot);
                      await versionsQuery.refetch();
                      toast.success(`Restored "${v.title}" as revision ${res.newRevision}`);
                    })
                    .catch((err) => toast.error(err instanceof Error ? err.message : "Restore failed."));
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
