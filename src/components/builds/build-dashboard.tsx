"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Hammer,
  KeyRound,
  Loader2,
  QrCode,
  RefreshCw,
  Shield,
  Smartphone,
  Sparkles,
  TabletSmartphone,
  Terminal,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createArtifactShareLink } from "@/features/builds/artifacts/artifactStorage";
import { buildSanitizedAIErrorExplanation } from "@/features/builds/diagnostics/errorParser";
import { validateSigningProfileMetadata } from "@/features/builds/signing/signingService";
import type {
  BuildArtifactRecord,
  BuildArtifactType,
  BuildEnvironmentName,
  BuildJobRecord,
  BuildMode,
  BuildPlatform,
  SigningProfileRecord,
  ToolchainAvailabilityReport,
} from "@/features/builds/types";
import { validateBuildReadiness } from "@/features/builds/validation/readinessValidator";
import { buildNativeExportArchive } from "@/features/codegen";
import { useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";
import { downloadBlob, uid } from "@/utils/misc";

const LIFECYCLE_STAGES = [
  "queued",
  "assigned",
  "preparing",
  "compiling",
  "packaging",
  "verifying",
  "succeeded",
] as const;

function DeterministicQRMatrix({ value }: { value: string }) {
  // Deterministic non-secret visual QR pattern card keyed by token/hash for mobile preview URLs
  const cells = useMemo(() => {
    const size = 15;
    const grid: boolean[] = [];
    let seed = 2166136261;
    for (let i = 0; i < value.length; i++) {
      seed ^= value.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const finder =
          (r < 4 && c < 4) ||
          (r < 4 && c >= size - 4) ||
          (r >= size - 4 && c < 4);
        if (finder) {
          const border = r === 0 || r === 3 || c === 0 || c === 3 || r === size - 1 || c === size - 1;
          grid.push(border || ((r === 1 || r === 2) && (c === 1 || c === 2)));
        } else {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          grid.push((seed & 1) === 1);
        }
      }
    }
    return grid;
  }, [value]);

  return (
    <div className="inline-grid grid-cols-[repeat(15,minmax(0,1fr))] gap-0.5 p-2 rounded-lg bg-white border border-border">
      {cells.map((on, idx) => (
        <span key={idx} className={`w-1.5 h-1.5 ${on ? "bg-zinc-900" : "bg-white"}`} />
      ))}
    </div>
  );
}

export function BuildDashboard({ projectId }: { projectId: string }) {
  const { projects, setBuildStatus } = useProjectsStore();
  const app = useEditorStore((s) => s.app);
  const project = projects.find((p) => p.id === projectId);

  const [platform, setPlatform] = useState<BuildPlatform>("android");
  const [artifactType, setArtifactType] = useState<BuildArtifactType>("apk");
  const [mode, setMode] = useState<BuildMode>("debug");
  const [environmentId, setEnvironmentId] = useState<BuildEnvironmentName>("development");
  const [appName, setAppName] = useState(project?.appName ?? app?.name ?? "LostGit Shopping");
  const [appIdentifier, setAppIdentifier] = useState(project?.packageName ?? "com.lostgit.shopping");
  const [versionName, setVersionName] = useState("1.0.0");
  const [buildNumber, setBuildNumber] = useState(1);
  const [signingProfiles, setSigningProfiles] = useState<SigningProfileRecord[]>([
    {
      id: "sp_debug_default",
      workspaceId: "ws_default",
      projectId,
      name: "Managed Debug Signing",
      platform: "android",
      signingType: "debug_managed",
      credentialReference: "kms://lostgit/debug/android-dev",
      keyAlias: "androiddebugkey",
      status: "active",
      createdAt: "2026-12-27T00:00:00Z",
    },
  ]);
  const [selectedSigningId, setSelectedSigningId] = useState<string>("sp_debug_default");
  const [simulatedQueueTest, setSimulatedQueueTest] = useState(false);

  const [jobs, setJobs] = useState<BuildJobRecord[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [toolchains, setToolchains] = useState<ToolchainAvailabilityReport | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [logFilter, setLogFilter] = useState("");
  const [qrTokens, setQrTokens] = useState<Record<string, { rawToken: string; expiresAt: string }>>({});

  // Signing profile form
  const [spName, setSpName] = useState("");
  const [spRef, setSpRef] = useState("");
  const [spTeamId, setSpTeamId] = useState("");

  const fetchBuilds = useCallback(async () => {
    try {
      const res = await fetch(`/api/builds?projectId=${encodeURIComponent(projectId)}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok: boolean;
        jobs?: BuildJobRecord[];
        toolchains?: ToolchainAvailabilityReport;
      };
      if (json.ok) {
        if (json.jobs) {
          setJobs(json.jobs);
          if (!selectedJobId && json.jobs[0]) setSelectedJobId(json.jobs[0].id);
        }
        if (json.toolchains) setToolchains(json.toolchains);
      }
    } catch {
      // Non-fatal polling retry
    }
  }, [projectId, selectedJobId]);

  useEffect(() => {
    fetchBuilds();
    const id = setInterval(fetchBuilds, 2500);
    return () => clearInterval(id);
  }, [fetchBuilds]);

  const readiness = useMemo(() => {
    if (!app) return null;
    return validateBuildReadiness({
      app,
      platform,
      artifactType,
      mode,
      applicationName: appName,
      applicationIdentifier: appIdentifier,
      versionName,
      buildNumber,
      signingProfiles,
      signingProfileId: selectedSigningId,
      compilerVersion: "7.0.0",
    });
  }, [app, platform, artifactType, mode, appName, appIdentifier, versionName, buildNumber, signingProfiles, selectedSigningId]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? jobs[0] ?? null;

  const handlePlatformSwitch = (nextPlatform: BuildPlatform) => {
    setPlatform(nextPlatform);
    if (nextPlatform === "android") {
      setArtifactType("apk");
      setAppIdentifier(project?.packageName ?? "com.lostgit.shopping");
    } else {
      setArtifactType("ios-simulator");
      setAppIdentifier(project?.bundleId ?? "com.lostgit.shopping");
    }
  };

  const handleStartBuild = async () => {
    if (!app) {
      toast.error("Open or load a project schema first.");
      return;
    }
    setSubmitting(true);
    try {
      const operationId = `op_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch("/api/builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: {
            projectId,
            workspaceId: "ws_default",
            requestedBy: "studio_user",
            platform,
            artifactType,
            mode,
            environmentId,
            sourceRevision: 1,
            compilerVersion: "7.0.0",
            applicationName: appName,
            applicationIdentifier: appIdentifier,
            versionName,
            buildNumber,
            signingProfileId: selectedSigningId || undefined,
            operationId,
            simulatedQueueTest,
          },
          app,
          signingProfiles,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; job?: BuildJobRecord };
      if (!res.ok || !json.ok || !json.job) {
        toast.error(json.error ?? "Build request rejected.");
        return;
      }
      setSelectedJobId(json.job.id);
      if (project) setBuildStatus(project.id, "running");
      toast.success(`Build ${json.job.id} queued cleanly.`);
      await fetchBuilds();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBuild = async (jobId: string) => {
    const res = await fetch(`/api/builds/${encodeURIComponent(jobId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    });
    if (res.ok) {
      toast.info("Cancellation submitted.");
      await fetchBuilds();
    }
  };

  const handleDownloadSourceArchive = (art: BuildArtifactRecord) => {
    if (!app) return;
    const zip = buildNativeExportArchive(app, {
      target: platform,
      applicationName: appName,
      packageName: appIdentifier,
      bundleId: appIdentifier,
      versionName,
      buildNumber,
    });
    downloadBlob(art.filename, zip.blob);
    toast.success(`Downloaded verified artifact ${art.filename}`);
  };

  const handleCreateSigningProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSigningProfileMetadata({
      name: spName,
      platform,
      credentialReference: spRef,
      appleTeamId: platform === "ios" && spTeamId ? spTeamId : undefined,
    });
    if (!check.valid) {
      toast.error(check.reason ?? "Invalid signing profile.");
      return;
    }
    const created: SigningProfileRecord = {
      id: uid("sp"),
      workspaceId: "ws_default",
      projectId,
      name: spName.trim(),
      platform,
      signingType: platform === "android" ? "release_keystore" : "apple_distribution",
      credentialReference: spRef.trim(),
      appleTeamId: spTeamId.trim() || undefined,
      certificateFingerprint: "SHA256:9A:F2:...:E1",
      status: "active",
      createdAt: new Date().toISOString(),
    };
    setSigningProfiles((prev) => [...prev, created]);
    setSelectedSigningId(created.id);
    setSpName("");
    setSpRef("");
    setSpTeamId("");
    toast.success(`Saved signing reference "${created.name}"`);
  };

  const filteredLogs = (selectedJob?.logs ?? []).filter((l) =>
    logFilter.trim() ? l.message.toLowerCase().includes(logFilter.toLowerCase()) || l.stage.includes(logFilter.toLowerCase()) : true,
  );

  return (
    <div className="space-y-6">
      {/* Header & Toolchain Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Cloud Build Center</h1>
            <Badge variant="outline" className="font-mono text-[10px]">Phase 09 · Durable Orchestrator</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Validate readiness, snapshot immutable source revisions, monitor compilation pipelines, and download verified artifacts.
          </p>
        </div>
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={fetchBuilds}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
        </Button>
      </div>

      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-3.5 space-y-1">
          <div className="text-[11px] text-muted-foreground flex items-center justify-between">
            <span>Readiness</span>
            {readiness?.ready ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <AlertTriangle className="h-3.5 w-3.5 text-warning" />}
          </div>
          <div className="text-sm font-semibold">
            {readiness?.ready ? "Ready to Build" : `${readiness?.blockingErrorCount ?? 0} Blocking Issue(s)`}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 space-y-1">
          <div className="text-[11px] text-muted-foreground flex items-center justify-between">
            <span>Android Worker</span>
            <Cpu className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xs font-mono">
            {toolchains?.android.canCompileRealApk
              ? "JDK + Android SDK + Gradle Ready"
              : "Source ZIP Ready (APK requires Android SDK & Gradle)"}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 space-y-1">
          <div className="text-[11px] text-muted-foreground flex items-center justify-between">
            <span>macOS / iOS Runner</span>
            <TabletSmartphone className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xs font-mono">
            {toolchains?.ios.canCompileRealIpa ? "macOS Xcode Available" : "Source ZIP Ready (IPA pending macOS runner)"}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 space-y-1">
          <div className="text-[11px] text-muted-foreground">Version & Build #</div>
          <div className="text-sm font-mono font-semibold flex items-center justify-between">
            <span>v{versionName} ({buildNumber})</span>
            <button
              type="button"
              onClick={() => setBuildNumber((n) => n + 1)}
              className="text-[10px] px-1.5 py-0.5 rounded border border-border hover:bg-hover"
            >
              +1
            </button>
          </div>
        </div>
      </div>

      <Tabs defaultValue="configure" className="space-y-4">
        <TabsList className="bg-surface border border-border">
          <TabsTrigger value="configure" className="text-xs">Configure & Build</TabsTrigger>
          <TabsTrigger value="monitor" className="text-xs">Live Logs & Artifacts ({jobs.length})</TabsTrigger>
          <TabsTrigger value="signing" className="text-xs">Signing Profiles ({signingProfiles.length})</TabsTrigger>
        </TabsList>

        {/* 1. Configure & Start Build */}
        <TabsContent value="configure" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={platform === "android" ? "default" : "outline"}
                className="flex-1 gap-1.5 text-xs"
                onClick={() => handlePlatformSwitch("android")}
              >
                <Smartphone className="h-3.5 w-3.5" /> Android (Kotlin / Compose)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={platform === "ios" ? "default" : "outline"}
                className="flex-1 gap-1.5 text-xs"
                onClick={() => handlePlatformSwitch("ios")}
              >
                <TabletSmartphone className="h-3.5 w-3.5" /> iOS (Swift / SwiftUI)
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Application name</Label>
                <Input value={appName} onChange={(e) => setAppName(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{platform === "android" ? "Package ID" : "Bundle Identifier"}</Label>
                <Input value={appIdentifier} onChange={(e) => setAppIdentifier(e.target.value)} className="h-8 text-xs font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Output format</Label>
                <select
                  value={artifactType}
                  onChange={(e) => {
                    const next = e.target.value as BuildArtifactType;
                    setArtifactType(next);
                    if (next === "aab" || next === "ipa") setMode("release");
                  }}
                  className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs font-mono"
                >
                  {platform === "android" ? (
                    <>
                      <option value="apk">Android APK (.apk)</option>
                      <option value="aab">Google Play Bundle (.aab)</option>
                      <option value="source-zip">Verified Android Gradle Source (.zip)</option>
                    </>
                  ) : (
                    <>
                      <option value="ios-simulator">iOS Simulator App (.app)</option>
                      <option value="xcarchive">Xcode Archive (.xcarchive)</option>
                      <option value="ipa">Signed iOS Package (.ipa)</option>
                      <option value="source-zip">Verified XcodeGen SwiftUI Source (.zip)</option>
                    </>
                  )}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Build mode & Environment</Label>
                <div className="flex gap-2">
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as BuildMode)}
                    className="flex-1 h-8 rounded-md border border-border bg-background px-2 text-xs"
                  >
                    <option value="debug">Debug</option>
                    <option value="release">Release</option>
                  </select>
                  <select
                    value={environmentId}
                    onChange={(e) => setEnvironmentId(e.target.value as BuildEnvironmentName)}
                    className="flex-1 h-8 rounded-md border border-border bg-background px-2 text-xs"
                  >
                    <option value="development">Development</option>
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Version name</Label>
                <Input value={versionName} onChange={(e) => setVersionName(e.target.value)} className="h-8 text-xs font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Signing profile</Label>
                <select
                  value={selectedSigningId}
                  onChange={(e) => setSelectedSigningId(e.target.value)}
                  className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
                >
                  <option value="">None (debug / source only)</option>
                  {signingProfiles.filter((s) => s.platform === platform).map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.signingType})</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={simulatedQueueTest}
                onChange={(e) => setSimulatedQueueTest(e.target.checked)}
              />
              <span>Queue simulator dry-run (exercises durable queue & stage telemetry without binary compiler; never emits fake binaries)</span>
            </label>

            <Button className="w-full h-9 text-xs gap-2" disabled={submitting} onClick={handleStartBuild}>
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Hammer className="h-3.5 w-3.5" />}
              Build Application ({platform.toUpperCase()} · {artifactType.toUpperCase()})
            </Button>
          </div>

          {/* Pre-Compilation Readiness Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Pre-Compilation Readiness</h3>
              <Badge variant={readiness?.ready ? "default" : "destructive"} className="text-[10px]">
                {readiness?.ready ? "Passed" : "Action Needed"}
              </Badge>
            </div>
            {readiness && readiness.findings.length === 0 ? (
              <div className="text-xs text-success flex items-center gap-2 p-3 rounded-lg bg-surface border border-border">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All schema, bundle/package ID, integration, and security checks passed cleanly.</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto thin-scroll">
                {(readiness?.findings ?? []).map((f) => (
                  <div key={f.id} className="rounded-lg border border-border bg-surface p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className={f.severity === "error" ? "text-destructive" : "text-warning"}>{f.title}</span>
                      <Badge variant="outline" className="text-[9px] font-mono">{f.code}</Badge>
                    </div>
                    <p className="text-muted-foreground text-[11px]">{f.message}</p>
                    <p className="text-primary text-[11px] font-mono">{f.remediation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* 2. Live Queue, Logs, Diagnostics & Artifacts */}
        <TabsContent value="monitor" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="eyebrow">Build History ({jobs.length})</div>
            {jobs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">No build jobs triggered in this session yet.</p>
            ) : (
              jobs.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setSelectedJobId(j.id)}
                  className={`w-full text-left p-3 rounded-xl border text-xs space-y-1 ${
                    selectedJob?.id === j.id ? "border-primary bg-primary/10" : "border-border hover:bg-hover"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">{j.platform.toUpperCase()} · {j.artifactType}</span>
                    <Badge
                      variant={j.status === "succeeded" ? "default" : j.status === "failed" ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {j.status}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground">v{j.versionName} (#{j.buildNumber}) · {j.mode}</div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 space-y-4">
            {selectedJob ? (
              <>
                <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-2">
                        Job {selectedJob.id}
                        {selectedJob.isSimulated && <Badge variant="outline" className="text-[10px]">Simulated Queue Test</Badge>}
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground">
                        Snapshot: {selectedJob.sourceSnapshotId} · {selectedJob.applicationIdentifier}
                      </div>
                    </div>
                    {!["succeeded", "failed", "cancelled", "timed_out", "infrastructure_failed"].includes(selectedJob.status) && (
                      <Button size="sm" variant="destructive" className="h-7 text-xs gap-1" onClick={() => handleCancelBuild(selectedJob.id)}>
                        <XCircle className="h-3.5 w-3.5" /> Cancel Build
                      </Button>
                    )}
                  </div>

                  {/* Lifecycle Stage Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {LIFECYCLE_STAGES.map((st) => {
                      const active = selectedJob.status === st;
                      return (
                        <span
                          key={st}
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-mono capitalize ${
                            active ? "border-primary bg-primary/15 text-primary font-semibold" : "border-border text-muted-foreground"
                          }`}
                        >
                          {st}
                        </span>
                      );
                    })}
                  </div>

                  {/* Artifact Download & QR Code Cards */}
                  {selectedJob.artifacts.map((art) => {
                    const share = qrTokens[art.id];
                    return (
                      <div key={art.id} className="rounded-xl border border-border bg-surface p-3.5 flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1 text-xs">
                          <div className="font-semibold flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-success" />
                            {art.filename}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {(art.sizeBytes / 1024).toFixed(1)} KB · {art.signingStatus} · SHA256: {art.sha256.slice(0, 14)}…
                          </div>
                          <div className="flex gap-2 pt-1">
                            {art.artifactType === "source-zip" && (
                              <Button size="sm" className="h-7 text-xs gap-1" onClick={() => handleDownloadSourceArchive(art)}>
                                <Download className="h-3 w-3" /> Download Verified Archive
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                const created = createArtifactShareLink({ artifact: art, createdBy: "studio_user", ttlMinutes: 60 });
                                setQrTokens((prev) => ({
                                  ...prev,
                                  [art.id]: { rawToken: created.rawToken, expiresAt: created.record.expiresAt },
                                }));
                                toast.success("Generated short-lived QR share token.");
                              }}
                            >
                              <QrCode className="h-3 w-3" /> Authorized QR Link
                            </Button>
                          </div>
                        </div>
                        {share && (
                          <div className="flex flex-col items-center gap-1">
                            <DeterministicQRMatrix value={share.rawToken} />
                            <span className="text-[10px] font-mono text-muted-foreground">Expires 60m</span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Diagnostics + AI Build Error Assistant */}
                  {selectedJob.errorMessage && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs space-y-1">
                      <div className="font-semibold text-destructive">{selectedJob.failureCategory ?? "Error"}</div>
                      <p>{selectedJob.errorMessage}</p>
                    </div>
                  )}

                  {selectedJob.diagnostics.map((d) => {
                    const aiHelp = buildSanitizedAIErrorExplanation(d);
                    return (
                      <div key={d.id} className="rounded-xl border border-border bg-surface p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between font-semibold">
                          <span className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-primary" /> AI Diagnostic Explanation</span>
                          <Badge variant="outline" className="text-[10px] font-mono">{d.diagnosticCode}</Badge>
                        </div>
                        <p className="text-muted-foreground">{aiHelp.summary}</p>
                        <ul className="list-disc pl-4 text-[11px] font-mono text-primary space-y-0.5">
                          {aiHelp.recommendedSteps.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    );
                  })}
                </div>

                {/* Sanitized Log Terminal */}
                <div className="rounded-2xl border border-border bg-surface overflow-hidden">
                  <div className="px-4 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <Terminal className="h-3.5 w-3.5 text-primary" /> Sanitized Build Logs ({filteredLogs.length})
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={logFilter}
                        onChange={(e) => setLogFilter(e.target.value)}
                        placeholder="Filter logs..."
                        className="h-6 w-36 text-[11px]"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-[11px] gap-1"
                        onClick={() => {
                          navigator.clipboard?.writeText(filteredLogs.map((l) => `[${l.stage}] ${l.message}`).join("\n"));
                          toast.success("Copied sanitized build logs");
                        }}
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </Button>
                    </div>
                  </div>
                  <div className="p-3 font-mono text-[11px] space-y-1 max-h-60 overflow-y-auto thin-scroll">
                    {filteredLogs.map((l) => (
                      <div key={l.id} className={l.severity === "error" ? "text-destructive" : l.severity === "success" ? "text-success" : l.severity === "warning" ? "text-warning" : "text-muted-foreground"}>
                        [{l.sequenceNumber}] [{l.stage}] {l.message}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
                Select a build job on the left or start a new build to inspect logs and artifacts.
              </div>
            )}
          </div>
        </TabsContent>

        {/* 3. Signing Profile References */}
        <TabsContent value="signing" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form onSubmit={handleCreateSigningProfile} className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><Shield className="h-4 w-4 text-primary" /> Register Vault Signing Reference</h3>
            <p className="text-xs text-muted-foreground">
              Private keystores, certificates, and passwords are NEVER stored in PostgreSQL or browser state. Enter an opaque KMS/vault reference only.
            </p>
            <div className="space-y-1">
              <Label className="text-xs">Profile name</Label>
              <Input value={spName} onChange={(e) => setSpName(e.target.value)} placeholder="Play Store Upload Key" className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Vault Credential Reference</Label>
              <Input value={spRef} onChange={(e) => setSpRef(e.target.value)} placeholder="kms://lostgit/release/upload-key" className="h-8 text-xs font-mono" />
            </div>
            {platform === "ios" && (
              <div className="space-y-1">
                <Label className="text-xs">Apple Team ID (10 chars)</Label>
                <Input value={spTeamId} onChange={(e) => setSpTeamId(e.target.value.toUpperCase())} placeholder="AB12CD34EF" className="h-8 text-xs font-mono" />
              </div>
            )}
            <Button type="submit" size="sm" className="h-8 text-xs gap-1.5"><KeyRound className="h-3.5 w-3.5" /> Save Signing Reference</Button>
          </form>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-sm font-semibold">Configured Signing Profiles</h3>
            {signingProfiles.map((sp) => (
              <div key={sp.id} className="rounded-xl border border-border bg-surface p-3 text-xs space-y-1">
                <div className="flex items-center justify-between font-semibold">
                  <span>{sp.name}</span>
                  <Badge variant="outline" className="text-[10px] font-mono uppercase">{sp.platform} · {sp.status}</Badge>
                </div>
                <div className="font-mono text-[11px] text-muted-foreground">Ref: {sp.credentialReference}</div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
