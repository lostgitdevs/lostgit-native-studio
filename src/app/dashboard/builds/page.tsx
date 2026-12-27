"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock, Cpu, Hammer, RefreshCw, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BuildJobRecord, ToolchainAvailabilityReport } from "@/features/builds/types";
import { builds as seedBuilds } from "@/data/team";
import { timeAgo } from "@/utils/misc";

interface ApiBuildsResponse {
  ok: boolean;
  jobs?: BuildJobRecord[];
  toolchains?: ToolchainAvailabilityReport;
}

export default function DashboardBuildsPage() {
  const [liveJobs, setLiveJobs] = useState<BuildJobRecord[]>([]);
  const [toolchains, setToolchains] = useState<ToolchainAvailabilityReport | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBuilds = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/builds", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as ApiBuildsResponse;
        if (data.jobs) setLiveJobs(data.jobs);
        if (data.toolchains) setToolchains(data.toolchains);
      }
    } catch {
      // Keep graceful local summary when offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBuilds();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cloud Build History</h1>
          <p className="text-sm text-muted-foreground">
            Live queue telemetry from the build orchestrator alongside host toolchain readiness and workspace archives.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadBuilds()} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button size="sm" asChild className="gap-1.5">
            <Link href="/studio/prj_atelier/build">
              <Hammer className="h-3.5 w-3.5" /> Open Build Runner
            </Link>
          </Button>
        </div>
      </div>

      {toolchains && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-card p-4 text-xs space-y-1">
            <div className="flex items-center justify-between font-medium">
              <span className="flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5 text-android" /> Android Worker Host Probe</span>
              <Badge variant={toolchains.android.canCompileRealApk ? "default" : "outline"} className="text-[10px] font-mono">
                {toolchains.android.canCompileRealApk ? "APK/AAB Ready" : "Source ZIP Ready · SDK Pending"}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              {toolchains.android.canCompileRealApk
                ? "JDK, Android SDK, and Gradle detected on host."
                : `Host (${toolchains.hostOs}) exports verified Kotlin/Gradle ZIP bundles; binary compilation requires: ${toolchains.android.missingRequirements.join(", ")}.`}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 text-xs space-y-1">
            <div className="flex items-center justify-between font-medium">
              <span className="flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5 text-ios" /> iOS Runner Host Probe</span>
              <Badge variant={toolchains.ios.canCompileRealIpa ? "default" : "outline"} className="text-[10px] font-mono">
                {toolchains.ios.canCompileRealIpa ? "IPA Ready" : "Source ZIP Ready · macOS Runner Required"}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              {toolchains.ios.canCompileRealIpa
                ? "macOS Xcode toolchain ready."
                : `Missing on host: ${toolchains.ios.missingRequirements.join(", ")}.`}
            </p>
          </div>
        </div>
      )}

      {liveJobs.length > 0 && (
        <div className="space-y-2">
          <div className="eyebrow">Active Orchestrator Queue ({liveJobs.length})</div>
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-subtle text-left text-muted-foreground">
                  <th className="p-3.5 font-medium">Application</th>
                  <th className="p-3.5 font-medium">Target</th>
                  <th className="p-3.5 font-medium">Mode</th>
                  <th className="p-3.5 font-medium">Status</th>
                  <th className="p-3.5 font-medium">Queued</th>
                  <th className="p-3.5 font-medium text-right">Console</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {liveJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-hover/40">
                    <td className="p-3.5 font-medium">
                      {job.applicationName}
                      <span className="ml-2 font-mono text-[10px] text-muted-foreground">{job.applicationIdentifier}</span>
                    </td>
                    <td className="p-3.5 uppercase font-mono">{job.platform} · {job.artifactType}</td>
                    <td className="p-3.5 font-mono">v{job.versionName} ({job.buildNumber}) · {job.mode}</td>
                    <td className="p-3.5">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        {job.status === "succeeded" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        ) : job.status === "failed" || job.status === "infrastructure_failed" || job.status === "cancelled" ? (
                          <XCircle className="h-3.5 w-3.5 text-destructive" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-info" />
                        )}
                        {job.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-muted-foreground">{timeAgo(job.queuedAt)}</td>
                    <td className="p-3.5 text-right">
                      <Link href={`/studio/${job.projectId}/build`} className="inline-flex items-center gap-1 text-primary hover:underline">
                        Inspect <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <div className="eyebrow">Workspace Sample History</div>
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-subtle text-left text-muted-foreground">
                <th className="p-3.5 font-medium">Build ID</th>
                <th className="p-3.5 font-medium">Platform</th>
                <th className="p-3.5 font-medium">Kind</th>
                <th className="p-3.5 font-medium">Version</th>
                <th className="p-3.5 font-medium">Status</th>
                <th className="p-3.5 font-medium">Duration</th>
                <th className="p-3.5 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {seedBuilds.map((job) => (
                <tr key={job.id} className="hover:bg-hover/40">
                  <td className="p-3.5 font-mono">{job.id}</td>
                  <td className="p-3.5 capitalize">{job.platform}</td>
                  <td className="p-3.5 font-mono">{job.kind}</td>
                  <td className="p-3.5 font-mono">{job.version}</td>
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1.5">
                      {job.status === "success" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      ) : job.status === "failed" ? (
                        <XCircle className="h-3.5 w-3.5 text-destructive" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-info" />
                      )}
                      {job.status}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono">{job.duration}</td>
                  <td className="p-3.5 text-muted-foreground">{timeAgo(job.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
