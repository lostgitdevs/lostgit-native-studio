import { isStudioWorker } from "@/lib/worker-runtime";
import { NextResponse } from "next/server";
import { sharedBuildOrchestrator } from "@/features/builds/orchestrator/buildQueue";
import { probeLocalToolchains } from "@/features/builds/worker/toolchainProbe";
import { getRuntimeEnvironmentReport } from "@/lib/env";

export async function GET() {
  if (isStudioWorker()) {
    return NextResponse.json(
      { ok: true, runtime: "cloudflare", scope: "liveness" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const env = getRuntimeEnvironmentReport();
  const toolchains = await probeLocalToolchains();
  const jobs = sharedBuildOrchestrator.listJobs();

  const healthy = env.errors.length === 0;
  return NextResponse.json(
    {
      ok: healthy,
      status: healthy ? "ok" : "degraded",
      app: "LostGit Native Studio",
      domain: env.domain,
      environment: env.environment,
      timestamp: new Date().toISOString(),
      checks: {
        supabaseConfigured: env.supabaseConfigured,
        billingMode: env.billingMode,
        livePaymentsAllowed: env.livePaymentsAllowed,
        aiLiveEnabled: env.aiLiveEnabled,
        configuredAiProviders: env.configuredAiProviders,
        androidBinaryToolchainReady: toolchains.android.canCompileRealApk,
        iosBinaryToolchainReady: toolchains.ios.canCompileRealIpa,
        buildQueueJobsCount: jobs.length,
      },
      warnings: env.warnings,
      errors: env.errors,
    },
    { status: healthy ? 200 : 503 },
  );
}
