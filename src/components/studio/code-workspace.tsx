"use client";

import Editor, { DiffEditor, type OnMount } from "@monaco-editor/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Crosshair,
  Download,
  FileCode2,
  GitCompare,
  Layers,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildNativeExportArchive,
  compileNativeProject,
  COMPONENT_COMPATIBILITY_MATRIX,
  type CompilerResult,
  type ExportTarget,
} from "@/features/codegen";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";
import { useThemeStore } from "@/stores/theme-store";
import { downloadBlob } from "@/utils/misc";

function monacoLang(lang: string): string {
  if (lang === "kotlin") return "java";
  if (lang === "toml" || lang === "yaml") return "ini";
  return lang;
}

export default function CodeWorkspace({ projectId }: { projectId: string }) {
  const project = useProjectsStore((s) => s.projects.find((p) => p.id === projectId));
  const app = useEditorStore((s) => s.app);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const setAiDrawerOpen = useEditorStore((s) => s.setAiDrawerOpen);
  const { theme } = useThemeStore();

  const effectiveApp = app ?? project?.app;

  const [prevSnapshotFiles, setPrevSnapshotFiles] = useState<Record<string, string>>({});
  const compiled = useMemo<CompilerResult | null>(() => {
    if (!effectiveApp) return null;
    return compileNativeProject(effectiveApp, {
      target: "both",
      applicationName: project?.appName || effectiveApp.name,
      packageName: project?.packageName ?? "com.lostgit.generated",
      bundleId: project?.bundleId ?? "com.lostgit.generated",
      includeTests: true,
      includeDocs: true,
      includeComments: true,
    });
  }, [effectiveApp, project?.appName, project?.packageName, project?.bundleId]);

  const files = useMemo(() => compiled?.files ?? [], [compiled]);
  const [filterPlatform, setFilterPlatform] = useState<"all" | "android" | "ios" | "shared" | "docs">("all");
  const [search, setSearch] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [unlockedPaths, setUnlockedPaths] = useState<Record<string, boolean>>({});
  const [openPaths, setOpenPaths] = useState<string[]>([]);
  const [activePath, setActivePath] = useState<string>("");
  const [diffMode, setDiffMode] = useState(false);
  const [bottomTab, setBottomTab] = useState<"diagnostics" | "matrix" | "deps" | "readiness">("diagnostics");

  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);

  useEffect(() => {
    if (files.length > 0 && (!activePath || !files.some((f) => f.path === activePath))) {
      const ktScreen = files.find((f) => f.path.includes("/ui/screens/"))?.path ?? files[0]!.path;
      const swiftScreen = files.find((f) => f.path.includes("/Views/Screens/"))?.path;
      const manifest = files.find((f) => f.path === "generation-manifest.json")?.path;
      setOpenPaths([ktScreen, swiftScreen, manifest].filter((x): x is string => Boolean(x)));
      setActivePath(ktScreen);
    }
  }, [files, activePath]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (filterPlatform !== "all" && f.platform !== filterPlatform) return false;
      if (search.trim() && !f.path.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });
  }, [files, filterPlatform, search]);

  const activeFile = files.find((f) => f.path === activePath) ?? files[0];
  const activeContent = activeFile ? (edits[activeFile.path] ?? activeFile.content) : "";
  const isEditable = activeFile ? Boolean(activeFile.editable || unlockedPaths[activeFile.path]) : false;

  const selectedSourceLocations = useMemo(() => {
    if (!compiled || selectedIds.length === 0) return [];
    return compiled.sourceMap.filter((loc) => selectedIds.includes(loc.componentId));
  }, [compiled, selectedIds]);

  const openFile = (path: string) => {
    if (!openPaths.includes(path)) setOpenPaths([...openPaths, path]);
    setActivePath(path);
  };

  const handleJumpToComponent = (platform: "android" | "ios") => {
    const loc = selectedSourceLocations.find((l) => l.platform === platform);
    if (!loc) {
      toast.info(`No ${platform} source mapping found for current selection.`);
      return;
    }
    openFile(loc.filePath);
    setTimeout(() => {
      editorRef.current?.revealLineInCenter(loc.startLine);
      editorRef.current?.setSelection({
        startLineNumber: loc.startLine,
        startColumn: 1,
        endLineNumber: loc.endLine,
        endColumn: 120,
      });
    }, 80);
  };

  const handleExport = (target: ExportTarget) => {
    if (!effectiveApp) return;
    const pkg = buildNativeExportArchive(
      effectiveApp,
      {
        target,
        applicationName: project?.appName || effectiveApp.name,
        packageName: project?.packageName ?? "com.lostgit.generated",
        bundleId: project?.bundleId ?? "com.lostgit.generated",
        includeTests: true,
        includeDocs: true,
      },
      edits,
    );
    downloadBlob(pkg.filename, pkg.blob);
    toast.success(`Exported ${pkg.filePaths.length} native source files (${pkg.filename})`);
  };

  const snapshotCurrentForDiff = () => {
    const map: Record<string, string> = {};
    for (const f of files) {
      map[f.path] = edits[f.path] ?? f.content;
    }
    setPrevSnapshotFiles(map);
    toast.success("Pinned current generated files as diff baseline");
  };

  const errCount = compiled?.diagnostics.filter((d) => d.severity === "error").length ?? 0;
  const warnCount = compiled?.diagnostics.filter((d) => d.severity === "warning").length ?? 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-background">
      {/* Top Toolbar */}
      <div className="px-4 py-2 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Badge variant="outline" className="font-mono text-[10px]">
            LostGit Compiler v{compiled?.compilerVersion ?? "7.0.0"}
          </Badge>
          <span className="text-muted-foreground font-mono text-[11px] hidden lg:inline">
            {files.length} files · {compiled?.durationMs ?? 1}ms · Android Kotlin + iOS SwiftUI
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedSourceLocations.length > 0 && (
            <>
              <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => handleJumpToComponent("android")}>
                <Crosshair className="h-3 w-3 text-emerald-500" /> Reveal Kotlin
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => handleJumpToComponent("ios")}>
                <Crosshair className="h-3 w-3 text-sky-500" /> Reveal Swift
              </Button>
            </>
          )}

          <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => setAiDrawerOpen(true)}>
            <Sparkles className="h-3 w-3 text-primary" /> AI Edit
          </Button>

          <Button
            size="sm"
            variant={diffMode ? "default" : "outline"}
            className="h-7 text-[11px] gap-1"
            onClick={() => {
              if (!diffMode && Object.keys(prevSnapshotFiles).length === 0) snapshotCurrentForDiff();
              setDiffMode((d) => !d);
            }}
          >
            <GitCompare className="h-3 w-3" /> {diffMode ? "Exit Diff" : "Compare Diff"}
          </Button>

          <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => handleExport("android")}>
            <Download className="h-3 w-3" /> Android ZIP
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => handleExport("ios")}>
            <Download className="h-3 w-3" /> iOS ZIP
          </Button>
          <Button size="sm" className="h-7 text-[11px] gap-1" onClick={() => handleExport("both")}>
            <Download className="h-3 w-3" /> Export All
          </Button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex">
        {/* Explorer */}
        <aside className="hidden md:flex w-68 border-r border-border bg-surface flex-col shrink-0">
          <div className="p-2 border-b border-border space-y-2">
            <div className="flex gap-1">
              {(["all", "android", "ios", "shared", "docs"] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setFilterPlatform(plat)}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-mono uppercase",
                    filterPlatform === plat ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {plat}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="h-3 w-3 text-muted-foreground absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter generated files..."
                className="w-full h-7 rounded border border-border bg-background pl-6 pr-2 text-[11px]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto thin-scroll p-1.5 space-y-0.5">
            {filteredFiles.map((f) => {
              const filename = f.path.split("/").slice(-1)[0];
              const isModified = edits[f.path] !== undefined;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  title={f.path}
                  className={cn(
                    "w-full px-2 py-1.5 rounded text-left text-[11px] font-mono flex items-center gap-1.5 truncate",
                    f.path === activeFile?.path ? "bg-hover text-foreground font-medium" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate flex-1">{filename}</span>
                  {isModified && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                  <span className="text-[9px] opacity-60 uppercase">{f.editable ? "custom" : f.platform}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Code Editor + Diagnostics */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Open File Tabs & Edit Policy Bar */}
          <div className="border-b border-border bg-subtle flex items-center justify-between gap-2 px-2">
            <div className="flex items-center overflow-x-auto">
              {openPaths.map((p) => {
                const name = p.split("/").slice(-1)[0] ?? p;
                const active = p === activeFile?.path;
                return (
                  <div
                    key={p}
                    onClick={() => setActivePath(p)}
                    className={cn(
                      "px-3 py-1.5 border-r border-border text-xs font-mono flex items-center gap-2 cursor-pointer shrink-0",
                      active ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = openPaths.filter((x) => x !== p);
                        setOpenPaths(next);
                        if (active && next[0]) setActivePath(next[0]);
                      }}
                      aria-label={`Close ${name}`}
                    >
                      <X className="h-3 w-3 opacity-60 hover:opacity-100" />
                    </button>
                  </div>
                );
              })}
            </div>

            {activeFile && (
              <div className="flex items-center gap-1.5 py-1 shrink-0 text-[11px]">
                {edits[activeFile.path] !== undefined && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10px] gap-1"
                    onClick={() => {
                      const nextEdits = { ...edits };
                      delete nextEdits[activeFile.path];
                      setEdits(nextEdits);
                      toast.info("Restored generated output");
                    }}
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </Button>
                )}
                {!activeFile.editable && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 text-[10px] gap-1"
                    onClick={() =>
                      setUnlockedPaths((u) => ({ ...u, [activeFile.path]: !u[activeFile.path] }))
                    }
                  >
                    {isEditable ? <Unlock className="h-3 w-3 text-amber-500" /> : <Lock className="h-3 w-3" />}
                    {isEditable ? "Unlocked" : "Read-only"}
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0">
            {activeFile && diffMode ? (
              <DiffEditor
                height="100%"
                language={monacoLang(activeFile.language)}
                theme={theme === "light" ? "light" : "vs-dark"}
                original={prevSnapshotFiles[activeFile.path] ?? activeFile.content}
                modified={activeContent}
                options={{ readOnly: true, fontSize: 12, automaticLayout: true }}
              />
            ) : (
              activeFile && (
                <Editor
                  height="100%"
                  language={monacoLang(activeFile.language)}
                  theme={theme === "light" ? "light" : "vs-dark"}
                  value={activeContent}
                  onMount={(ed) => {
                    editorRef.current = ed;
                  }}
                  onChange={(val) => {
                    if (val !== undefined && isEditable) {
                      setEdits((prev) => ({ ...prev, [activeFile.path]: val }));
                    }
                  }}
                  options={{
                    readOnly: !isEditable,
                    minimap: { enabled: false },
                    fontSize: 13,
                    wordWrap: "on",
                    automaticLayout: true,
                  }}
                />
              )
            )}
          </div>

          {/* Bottom Inspector Panel */}
          <div className="h-44 border-t border-border bg-surface flex flex-col">
            <div className="px-3 py-1 border-b border-border flex items-center gap-4 text-[11px]">
              {(
                [
                  { id: "diagnostics", label: `Diagnostics (${errCount} err / ${warnCount} warn)` },
                  { id: "matrix", label: "Compatibility Matrix" },
                  { id: "deps", label: `Dependencies (${compiled?.dependencies.length ?? 0})` },
                  { id: "readiness", label: "Build Readiness" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBottomTab(t.id)}
                  className={cn(
                    "font-mono py-0.5 uppercase",
                    bottomTab === t.id ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 p-3 overflow-y-auto text-[11px] font-mono">
              {bottomTab === "diagnostics" && (
                <div className="space-y-1">
                  {(compiled?.diagnostics ?? []).length === 0 ? (
                    <div className="text-emerald-500">0 compiler errors · 0 warnings across Android & iOS targets.</div>
                  ) : (
                    compiled?.diagnostics.map((d, i) => (
                      <div key={i} className="flex items-start gap-2 text-muted-foreground">
                        <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0 mt-0.5", d.severity === "error" ? "text-destructive" : "text-amber-500")} />
                        <span>
                          [{d.platform.toUpperCase()} · {d.code}] {d.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {bottomTab === "matrix" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {COMPONENT_COMPATIBILITY_MATRIX.map((row) => (
                    <div key={row.type} className="rounded border border-border bg-card p-2 flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{row.type}</span>
                      <Badge variant={row.androidStatus === "supported" ? "outline" : "secondary"} className="text-[9px]">
                        {row.androidStatus}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}

              {bottomTab === "deps" && (
                <div className="space-y-1.5 text-muted-foreground">
                  {compiled?.dependencies.map((dep, i) => (
                    <div key={i}>
                      [{dep.platform.toUpperCase()}] {dep.coordinate} @ {dep.version} — {dep.purpose}
                    </div>
                  ))}
                </div>
              )}

              {bottomTab === "readiness" && (
                <div className="space-y-1 text-muted-foreground">
                  <div className="flex items-center gap-2 text-foreground">
                    <Layers className="h-3.5 w-3.5 text-primary" />
                    <span>Android: Gradle 8.11.1 / AGP 8.7.3 / Kotlin 2.0.21 / Compose BOM 2024.12.01 (open android/ in Android Studio)</span>
                  </div>
                  <div>iOS: Swift 5.10 / SwiftUI (Package.swift + project.yml — run `xcodegen generate` on macOS Xcode)</div>
                  <div>Cloud Compilation & APK/AAB/IPA signing runners arrive in Phase 09.</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
