"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  Cloud,
  Code2,
  Database,
  Download,
  Hammer,
  History,
  Layers,
  PenTool,
  Play,
  Plug,
  Redo2,
  RotateCcw,
  Rocket,
  Save,
  Settings,
  Smartphone,
  Sparkles,
  TabletSmartphone,
  Undo2,
  Upload,
  Users,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { AIAssistantPanel } from "@/components/ai/ai-assistant-panel";
import { CollaborationPanel } from "@/components/collaboration/CollaborationPanel";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { team } from "@/data/team";
import { useAuth } from "@/features/auth/AuthProvider";
import { createProjectZipBlob, parseImportedProjectJson, serializeProjectJson } from "@/features/portability";
import { diffAppSchemas } from "@/features/sync/ConflictResolver";
import { formatSyncStatusLabel } from "@/features/sync/SyncEngine";
import {
  listMigratableLocalProjects,
  migrateLocalProjectsToCloud,
  studioSyncEngine,
} from "@/features/sync/studioSyncClient";
import { clearAutosave, loadAutosave, type AutosavedDraft } from "@/lib/storage/db";
import { cn } from "@/lib/utils";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";
import type { SyncMetadata } from "@/types/cloud";
import { downloadBlob, initials, isTypingTarget } from "@/utils/misc";

const studioModes = [
  { seg: "design", label: "Design", icon: Layers },
  { seg: "draw", label: "Draw", icon: PenTool },
  { seg: "workflows", label: "Workflows", icon: Workflow },
  { seg: "database", label: "Database", icon: Database },
  { seg: "code", label: "Code", icon: Code2 },
  { seg: "preview", label: "Preview", icon: Play },
  { seg: "integrations", label: "APIs", icon: Plug },
  { seg: "build", label: "Build", icon: Hammer },
  { seg: "publish", label: "Publish", icon: Rocket },
  { seg: "history", label: "History", icon: History },
  { seg: "settings", label: "Settings", icon: Settings },
];

export function StudioShell({ children }: { children: ReactNode }) {
  const params = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const projectId = params?.projectId ?? "";

  const { projects, updateProject, updateProjectApp, saveSnapshot } = useProjectsStore();
  const {
    projectId: loadedId,
    app,
    platformView,
    saveStatus,
    lastAutosaveAt,
    past,
    future,
    aiDrawerOpen,
    loadProject,
    replaceApp,
    setPlatformView,
    undo,
    redo,
    duplicateSelected,
    deleteSelected,
    copySelected,
    pasteClipboard,
    selectComponent,
    markSaved,
    setAiDrawerOpen,
  } = useEditorStore();

  const project = projects.find((p) => p.id === projectId);
  const { user, cloudConfigured } = useAuth();
  const activeWorkspaceId = useCloudWorkspaceStore((s) => s.activeWorkspaceId);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(project?.name ?? "");
  const [recoverableDraft, setRecoverableDraft] = useState<AutosavedDraft | null>(null);
  const [syncMeta, setSyncMeta] = useState<SyncMetadata | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [collabDrawerOpen, setCollabDrawerOpen] = useState(false);
  const [localUnmigratedCount, setLocalUnmigratedCount] = useState(0);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = studioSyncEngine.subscribe((pid, meta) => {
      if (pid === projectId) {
        setSyncMeta(meta);
        if (meta.state === "conflict") setConflictOpen(true);
      }
    });
    return unsub;
  }, [projectId]);

  useEffect(() => {
    if (cloudConfigured && user) {
      void listMigratableLocalProjects().then((list) => setLocalUnmigratedCount(list.length));
    } else {
      setLocalUnmigratedCount(0);
    }
  }, [cloudConfigured, user, projectId]);

  useEffect(() => {
    if (project && loadedId !== project.id) {
      loadProject(project.id, project.app);
      setTitleValue(project.name);
      void studioSyncEngine
        .initProject({
          localProjectId: project.id,
          remoteProjectId: null,
          accountId: user?.id ?? null,
          workspaceId: activeWorkspaceId,
          baselineDocument: project.app,
        })
        .then(setSyncMeta);
      void loadAutosave(project.id).then((draft) => {
        if (draft && new Date(draft.updatedAt).getTime() > new Date(project.updatedAt).getTime() + 1000) {
          setRecoverableDraft(draft);
        }
      });
    }
  }, [project, loadedId, loadProject, user?.id, activeWorkspaceId]);

  useEffect(() => {
    if (project && app && loadedId === project.id && saveStatus === "unsaved") {
      updateProjectApp(project.id, app);
      void studioSyncEngine.recordLocalEdit(project.id, app);
    }
  }, [app, loadedId, project, saveStatus, updateProjectApp]);

  const handleSave = () => {
    if (!project || !app) return;
    updateProjectApp(project.id, app);
    saveSnapshot(project.id, "Manual save");
    void clearAutosave(project.id);
    setRecoverableDraft(null);
    markSaved();
    if (syncMeta?.remoteProjectId && user) {
      void studioSyncEngine.flushCloudSave(project.id, app, user.id).then((nextMeta) => {
        if (nextMeta.state === "synced") {
          toast.success(`Saved to cloud (rev ${nextMeta.lastConfirmedRevision})`);
        } else {
          toast.info("Saved on this device; cloud sync queued.");
        }
      });
    } else {
      toast.success("Saved locally and recorded snapshot");
    }
  };

  const syncBadge = formatSyncStatusLabel(syncMeta?.state ?? (saveStatus === "saved" ? "saved_locally" : "pending_sync"));
  const syncDotColor =
    syncBadge.tone === "green"
      ? "bg-emerald-500"
      : syncBadge.tone === "blue"
        ? "bg-sky-500 animate-pulse"
        : syncBadge.tone === "orange"
          ? "bg-orange-500"
          : syncBadge.tone === "red"
            ? "bg-destructive"
            : "bg-amber-500";

  const handleExportJson = () => {
    if (!project) return;
    const current: typeof project = app ? { ...project, app } : project;
    const blob = new Blob([serializeProjectJson(current)], { type: "application/json" });
    downloadBlob(`${project.name.toLowerCase().replace(/\s+/g, "-")}.lostgit.json`, blob);
    toast.success("Exported validated .lostgit.json");
  };

  const handleExportZip = () => {
    if (!project) return;
    const current: typeof project = app ? { ...project, app } : project;
    downloadBlob(`${project.name.toLowerCase().replace(/\s+/g, "-")}-bundle.zip`, createProjectZipBlob(current));
    toast.success("Exported project JSON + native source ZIP");
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !project) return;
    const text = await file.text();
    const parsed = parseImportedProjectJson(text);
    if (!parsed.ok) {
      toast.error(`Schema validation failed: ${parsed.error}`);
      return;
    }
    replaceApp(parsed.app, "Import validated JSON");
    updateProjectApp(project.id, parsed.app);
    toast.success(`Imported & validated "${parsed.app.name}"`);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && e.key.toLowerCase() === "z" && e.shiftKey) {
        e.preventDefault();
        redo();
      } else if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (mod && e.key.toLowerCase() === "c") {
        e.preventDefault();
        copySelected();
      } else if (mod && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteClipboard();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === "Escape") {
        selectComponent(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!project) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground p-6 text-center space-y-4">
        <h1 className="text-xl font-semibold">Project not found</h1>
        <p className="text-sm text-muted-foreground">
          This project may have been permanently deleted from your browser storage.
        </p>
        <Button asChild>
          <Link href="/dashboard">Return to Dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden">
      <header className="h-12 px-2.5 sm:px-3 border-b border-border bg-surface flex items-center justify-between gap-2 shrink-0 overflow-x-auto thin-scroll">
        <div className="flex items-center gap-2 shrink-0">
          <BrandLogo variant="icon" href="/dashboard" />
          <Button variant="ghost" size="icon" className="h-7 w-7" asChild title="Back to dashboard">
            <Link href="/dashboard" aria-label="Back to dashboard">
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </Button>

          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (titleValue.trim()) updateProject(project.id, { name: titleValue.trim() });
                setEditingTitle(false);
              }}
            >
              <Input
                value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
                onBlur={() => {
                  if (titleValue.trim()) updateProject(project.id, { name: titleValue.trim() });
                  setEditingTitle(false);
                }}
                className="h-7 w-36 text-xs"
                autoFocus
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTitleValue(project.name);
                setEditingTitle(true);
              }}
              className="text-xs font-semibold px-1.5 py-1 rounded hover:bg-hover truncate max-w-[140px]"
              title="Click to rename"
            >
              {project.name}
            </button>
          )}

          <Badge
            variant="outline"
            className="text-[10px] font-mono hidden xl:inline-flex items-center gap-1.5"
            title={syncMeta?.lastErrorMessage ?? (lastAutosaveAt ? `IndexedDB autosaved at ${lastAutosaveAt}` : undefined)}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", syncDotColor)} />
            {syncBadge.label}
          </Badge>

          <div className="hidden md:flex items-center border-l border-border pl-2 ml-1 gap-0.5">
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={past.length === 0} onClick={undo} title="Undo (Ctrl+Z)">
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={future.length === 0} onClick={redo} title="Redo (Ctrl+Shift+Z)">
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleSave} title="Save snapshot (Ctrl+S)">
              <Save className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleExportJson} title="Export .lostgit.json">
              <Download className="h-3.5 w-3.5" />
            </Button>
            <input ref={importInputRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportJsonFile} />
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => importInputRef.current?.click()} title="Import validated JSON">
              <Upload className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <nav className="flex items-center gap-0.5 bg-background border border-border rounded-lg p-0.5 shrink-0" aria-label="Studio modes">
          {studioModes.map((m) => {
            const Icon = m.icon;
            const href = `/studio/${project.id}/${m.seg}`;
            const active = pathname === href || (pathname === `/studio/${project.id}` && m.seg === "design");
            return (
              <Link
                key={m.seg}
                href={href}
                className={cn(
                  "px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden lg:inline">{m.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center rounded-lg border border-border bg-background p-0.5">
            {(
              [
                { id: "both" as const, label: "Both" },
                { id: "android" as const, label: "Android", icon: Smartphone },
                { id: "ios" as const, label: "iOS", icon: TabletSmartphone },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPlatformView(opt.id)}
                className={cn(
                  "px-2 py-0.5 rounded text-[11px] font-medium transition-colors",
                  platformView === opt.id ? "bg-hover text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="hidden xl:flex -space-x-1.5 px-1">
            {team.slice(0, 3).map((u) => (
              <span
                key={u.id}
                title={u.name}
                className="h-6 w-6 rounded-full border border-background bg-elevated text-[10px] font-semibold flex items-center justify-center"
              >
                {initials(u.name)}
              </span>
            ))}
          </div>

          <Button
            variant={collabDrawerOpen ? "default" : "outline"}
            size="sm"
            className="h-7 px-2 text-xs gap-1"
            onClick={() => setCollabDrawerOpen((v) => !v)}
          >
            <Users className="h-3 w-3" />
            <span className="hidden sm:inline">Team</span>
          </Button>

          <Button
            variant={aiDrawerOpen ? "default" : "outline"}
            size="sm"
            className="h-7 px-2 text-xs gap-1"
            onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
          >
            <Sparkles className="h-3 w-3" />
            <span className="hidden sm:inline">AI</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs gap-1 hidden md:inline-flex"
            onClick={handleExportZip}
            title="Export complete ZIP bundle"
          >
            ZIP
          </Button>

          <Button
            size="sm"
            variant="secondary"
            className="h-7 px-2.5 text-xs gap-1 hidden sm:inline-flex"
            onClick={() => router.push(`/studio/${project.id}/preview`)}
          >
            <Play className="h-3 w-3" /> Run
          </Button>

          <Button
            size="sm"
            className="h-7 px-2.5 text-xs gap-1 hidden md:inline-flex"
            onClick={() => router.push(`/studio/${project.id}/build`)}
          >
            <Check className="h-3 w-3" /> Build
          </Button>

          <ThemeToggle compact />
        </div>
      </header>

      {cloudConfigured && user && localUnmigratedCount > 0 && !syncMeta?.remoteProjectId && (
        <div className="px-4 py-1.5 bg-subtle border-b border-border flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 text-muted-foreground">
            <Cloud className="h-3.5 w-3.5 text-primary" />
            <span>
              <strong>{localUnmigratedCount}</strong> local IndexedDB project(s) available to upload to your cloud workspace.
            </span>
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="h-6 text-[11px]"
              disabled={!activeWorkspaceId}
              onClick={() => {
                if (!activeWorkspaceId || !user) return;
                void migrateLocalProjectsToCloud({
                  projectIds: [project.id],
                  workspaceId: activeWorkspaceId,
                  accountId: user.id,
                }).then((res) => {
                  if (res.migrated.length > 0) {
                    toast.success("Uploaded local project safely to Supabase Cloud");
                    setLocalUnmigratedCount((c) => Math.max(0, c - 1));
                  } else if (res.failed[0]) {
                    toast.error(res.failed[0].error);
                  }
                });
              }}
            >
              Upload current project
            </Button>
          </div>
        </div>
      )}

      {recoverableDraft && (
        <div className="px-4 py-1.5 bg-primary/10 border-b border-primary/30 flex items-center justify-between text-xs">
          <span>
            IndexedDB autosave found from {new Date(recoverableDraft.updatedAt).toLocaleTimeString()}.
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="h-6 text-[11px] gap-1"
              onClick={() => {
                replaceApp(recoverableDraft.app, "Recover IndexedDB autosave");
                setRecoverableDraft(null);
                toast.success("Recovered autosaved project draft");
              }}
            >
              <RotateCcw className="h-3 w-3" /> Recover draft
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 text-[11px]"
              onClick={() => {
                void clearAutosave(project.id);
                setRecoverableDraft(null);
              }}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <Dialog open={conflictOpen} onOpenChange={setConflictOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Synchronization Conflict Detected</DialogTitle>
            <DialogDescription>
              Another session saved a newer cloud revision of this project. Your local changes are preserved. Choose how to resolve:
            </DialogDescription>
          </DialogHeader>
          {app && syncMeta?.baselineDocument && (
            <div className="rounded-lg border border-border bg-subtle p-3 space-y-1 text-xs">
              {diffAppSchemas(app, syncMeta.baselineDocument).summaryLines.map((line, idx) => (
                <div key={idx} className="font-mono text-[11px] text-muted-foreground">• {line}</div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                handleExportJson();
              }}
            >
              Export recovery JSON
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!project || !app) return;
                const copy = useProjectsStore.getState().createProject({
                  name: `${project.name} (Conflict Recovery)`,
                  customApp: structuredClone(app),
                });
                setConflictOpen(false);
                toast.success(`Saved local copy as "${copy.name}"`);
              }}
            >
              Save local as separate project
            </Button>
            {syncMeta?.baselineDocument && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (syncMeta.baselineDocument) {
                    replaceApp(syncMeta.baselineDocument, "Restore baseline revision");
                  }
                  setConflictOpen(false);
                }}
              >
                Keep baseline copy
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex-1 min-h-0 flex relative" data-no-smooth>
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">{children}</div>
        {collabDrawerOpen && (
          <aside className="w-80 sm:w-96 shrink-0 h-full z-20 border-l border-border bg-surface p-3 overflow-y-auto thin-scroll shadow-xl">
            <CollaborationPanel projectId={project.id} />
          </aside>
        )}
        {aiDrawerOpen && (
          <aside className="w-80 sm:w-96 shrink-0 h-full z-20 shadow-xl animate-in slide-in-from-right-4 fade-in duration-200">
            <AIAssistantPanel onClose={() => setAiDrawerOpen(false)} />
          </aside>
        )}
      </div>
    </div>
  );
}
