"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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
  MoreHorizontal,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import type { AppSchema } from "@/types";
import { downloadBlob, initials, isTypingTarget } from "@/utils/misc";

const primaryStudioModes = [
  { seg: "design", label: "Design", icon: Layers },
  { seg: "draw", label: "Draw", icon: PenTool },
  { seg: "workflows", label: "Workflows", icon: Workflow },
  { seg: "database", label: "Database", icon: Database },
  { seg: "code", label: "Code", icon: Code2 },
  { seg: "preview", label: "Preview", icon: Play },
];

const overflowStudioModes = [
  { seg: "integrations", label: "APIs & Integrations", icon: Plug },
  { seg: "publish", label: "Publish Center", icon: Rocket },
  { seg: "history", label: "Version History", icon: History },
  { seg: "settings", label: "Project Settings", icon: Settings },
];

export function StudioShell({ children }: { children: ReactNode }) {
  const params = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const projectId = params?.projectId ?? "";

  const project = useProjectsStore((s) => s.projects.find((p) => p.id === projectId));
  const updateProject = useProjectsStore((s) => s.updateProject);
  const updateProjectApp = useProjectsStore((s) => s.updateProjectApp);
  const saveSnapshot = useProjectsStore((s) => s.saveSnapshot);

  const loadedId = useEditorStore((s) => s.projectId);
  const app = useEditorStore((s) => s.app);
  const revision = useEditorStore((s) => s.revision);
  const platformView = useEditorStore((s) => s.platformView);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const lastAutosaveAt = useEditorStore((s) => s.lastAutosaveAt);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const aiDrawerOpen = useEditorStore((s) => s.aiDrawerOpen);
  const loadProject = useEditorStore((s) => s.loadProject);
  const replaceApp = useEditorStore((s) => s.replaceApp);
  const setPlatformView = useEditorStore((s) => s.setPlatformView);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const copySelected = useEditorStore((s) => s.copySelected);
  const pasteClipboard = useEditorStore((s) => s.pasteClipboard);
  const selectComponent = useEditorStore((s) => s.selectComponent);
  const markSaved = useEditorStore((s) => s.markSaved);
  const setAiDrawerOpen = useEditorStore((s) => s.setAiDrawerOpen);

  const { user, cloudConfigured } = useAuth();
  const activeWorkspaceId = useCloudWorkspaceStore((s) => s.activeWorkspaceId);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(project?.name ?? "");
  const [recoverableDraft, setRecoverableDraft] = useState<AutosavedDraft | null>(null);
  const [syncMeta, setSyncMeta] = useState<SyncMetadata | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [collabDrawerOpen, setCollabDrawerOpen] = useState(false);
  const [aiExpanded, setAiExpanded] = useState(false);
  const [localUnmigratedCount, setLocalUnmigratedCount] = useState(0);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lastSyncedEditRef = useRef<{ projectId: string; revision: number; app: AppSchema } | null>(null);
  const projectApp = project?.app;
  const projectName = project?.name;
  const projectUpdatedAt = project?.updatedAt;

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
    let active = true;
    if (cloudConfigured && user) {
      void listMigratableLocalProjects().then((list) => {
        if (active) setLocalUnmigratedCount(list.length);
      });
    } else {
      setLocalUnmigratedCount(0);
    }
    return () => {
      active = false;
    };
  }, [cloudConfigured, user, projectId]);

  useEffect(() => {
    let active = true;
    if (!projectId || !projectApp || loadedId === projectId) return;

    lastSyncedEditRef.current = { projectId, revision: 0, app: projectApp };
    loadProject(projectId, projectApp);
    setTitleValue(projectName ?? "");
    setRecoverableDraft(null);

    void studioSyncEngine
      .initProject({
        localProjectId: projectId,
        remoteProjectId: null,
        accountId: user?.id ?? null,
        workspaceId: activeWorkspaceId,
        baselineDocument: projectApp,
      })
      .then((meta) => {
        if (active) setSyncMeta(meta);
      });

    void loadAutosave(projectId).then((draft) => {
      if (
        active &&
        draft &&
        projectUpdatedAt &&
        new Date(draft.updatedAt).getTime() > new Date(projectUpdatedAt).getTime() + 1000
      ) {
        setRecoverableDraft(draft);
      }
    });

    return () => {
      active = false;
    };
  }, [projectId, projectApp, projectName, projectUpdatedAt, loadedId, loadProject, user?.id, activeWorkspaceId]);

  useEffect(() => {
    if (!projectId || !app || loadedId !== projectId || revision === 0) return;
    const prev = lastSyncedEditRef.current;
    if (prev && prev.projectId === projectId && prev.revision === revision && prev.app === app) {
      return;
    }
    lastSyncedEditRef.current = { projectId, revision, app };
    updateProjectApp(projectId, app);
    void studioSyncEngine.recordLocalEdit(projectId, app);
  }, [app, loadedId, projectId, revision, updateProjectApp]);

  const handleSave = useCallback(() => {
    const currentApp = useEditorStore.getState().app;
    const currentProject = useProjectsStore.getState().projects.find((p) => p.id === projectId);
    if (!currentProject || !currentApp) return;

    updateProjectApp(currentProject.id, currentApp);
    saveSnapshot(currentProject.id, "Manual save");
    void clearAutosave(currentProject.id);
    setRecoverableDraft(null);
    markSaved();

    const currentSync = studioSyncEngine.getState(currentProject.id);
    if (currentSync?.remoteProjectId && user) {
      void studioSyncEngine.flushCloudSave(currentProject.id, currentApp, user.id).then((nextMeta) => {
        if (nextMeta.state === "synced") {
          toast.success(`Saved to cloud (rev ${nextMeta.lastConfirmedRevision})`);
        } else {
          toast.info("Saved on this device; cloud sync queued.");
        }
      });
    } else {
      toast.success("Saved locally and recorded snapshot");
    }
  }, [markSaved, projectId, saveSnapshot, updateProjectApp, user]);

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
  }, [handleSave, undo, redo, duplicateSelected, copySelected, pasteClipboard, deleteSelected, selectComponent]);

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
      <header className="h-[52px] px-3 border-b border-border bg-surface flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <BrandLogo variant="icon" href="/dashboard" />
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" asChild title="Back to dashboard">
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
              className="text-[13px] font-semibold px-1.5 py-1 rounded hover:bg-hover truncate max-w-[140px]"
              title="Click to rename"
            >
              {project.name}
            </button>
          )}

          <Badge
            variant="outline"
            className="text-[10px] font-mono hidden xl:inline-flex items-center gap-1.5 shrink-0"
            title={syncMeta?.lastErrorMessage ?? (lastAutosaveAt ? `IndexedDB autosaved at ${lastAutosaveAt}` : undefined)}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", syncDotColor)} />
            {syncBadge.label}
          </Badge>

          <div className="hidden md:flex items-center border-l border-border pl-1.5 ml-1 gap-0.5 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Shift+Z)">
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleSave} title="Save snapshot (Ctrl+S)">
              <Save className="h-3.5 w-3.5" />
            </Button>
          </div>
          <input ref={importInputRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportJsonFile} />
        </div>

        <nav className="flex items-center gap-0.5 bg-background border border-border rounded-lg p-0.5 shrink-0" aria-label="Studio modes">
          {primaryStudioModes.map((m) => {
            const Icon = m.icon;
            const href = `/studio/${project.id}/${m.seg}`;
            const active = pathname === href || (pathname === `/studio/${project.id}` && m.seg === "design");
            return (
              <Link
                key={m.seg}
                href={href}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{m.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center rounded-lg border border-border bg-background p-0.5">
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

          <Button
            variant={collabDrawerOpen ? "default" : "outline"}
            size="sm"
            className="h-7 px-2 text-xs gap-1"
            onClick={() => setCollabDrawerOpen((v) => !v)}
            title="Collaboration & team"
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Team</span>
          </Button>

          <Button
            variant={aiDrawerOpen ? "default" : "outline"}
            size="sm"
            className="h-7 px-2 text-xs gap-1"
            onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
            title="Toggle LostGit AI"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">AI</span>
          </Button>

          <Button
            size="sm"
            variant={pathname.endsWith("/build") ? "default" : "secondary"}
            className="h-7 px-2.5 text-xs gap-1 hidden sm:inline-flex"
            onClick={() => router.push(`/studio/${project.id}/build`)}
          >
            <Hammer className="h-3.5 w-3.5" /> Build
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="More studio actions" title="More tools & exports">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 text-xs">
              {overflowStudioModes.map((m) => {
                const Icon = m.icon;
                return (
                  <DropdownMenuItem key={m.seg} onClick={() => router.push(`/studio/${project.id}/${m.seg}`)}>
                    <Icon className="mr-2 h-3.5 w-3.5" /> {m.label}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleExportJson}>
                <Download className="mr-2 h-3.5 w-3.5" /> Export .lostgit.json
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => importInputRef.current?.click()}>
                <Upload className="mr-2 h-3.5 w-3.5" /> Import JSON schema
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportZip}>
                <Download className="mr-2 h-3.5 w-3.5" /> Export native ZIP
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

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
          <aside
            className={cn(
              "shrink-0 h-full z-30 shadow-2xl max-xl:fixed max-xl:right-0 max-xl:top-[52px] max-xl:bottom-0 transition-[width] duration-150",
              aiExpanded ? "w-[440px] max-w-[92vw]" : "w-[360px] max-w-[90vw]",
            )}
          >
            <AIAssistantPanel
              expanded={aiExpanded}
              onToggleExpand={() => setAiExpanded((v) => !v)}
              onClose={() => setAiDrawerOpen(false)}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
