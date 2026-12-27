import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sharedBuildOrchestrator } from "@/features/builds/orchestrator/buildQueue";
import type { SigningProfileRecord } from "@/features/builds/types";
import {
  createImmutableBuildSnapshot,
  validateBuildReadiness,
  validateBuildRequest,
} from "@/features/builds/validation/readinessValidator";
import { runAndroidBuildWorkerAttempt } from "@/features/builds/worker/androidWorker";
import { runIOSBuildWorkerAttempt } from "@/features/builds/worker/iosWorkerAdapter";
import { probeLocalToolchains } from "@/features/builds/worker/toolchainProbe";
import { AppSchemaZod } from "@/schemas/appSchema";
import type { AppSchema } from "@/types";

const SubmitBuildPayloadSchema = z.object({
  request: z.unknown(),
  app: AppSchemaZod,
  signingProfiles: z.array(z.unknown()).optional(),
});

export async function GET(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  const projectId = req.nextUrl.searchParams.get("projectId") ?? undefined;
  const toolchains = await probeLocalToolchains();
  return NextResponse.json({
    ok: true,
    jobs: sharedBuildOrchestrator.listJobs(projectId),
    usage: sharedBuildOrchestrator.listUsageEvents(),
    toolchains,
  });
}

export async function POST(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsedPayload = SubmitBuildPayloadSchema.safeParse(raw);
  if (!parsedPayload.success) {
    return NextResponse.json(
      { ok: false, error: parsedPayload.error.issues[0]?.message ?? "Malformed build submission payload." },
      { status: 400 },
    );
  }

  const reqCheck = validateBuildRequest(parsedPayload.data.request);
  if (!reqCheck.ok) {
    return NextResponse.json({ ok: false, error: reqCheck.error }, { status: 400 });
  }

  const request = reqCheck.request;
  const app = parsedPayload.data.app as unknown as AppSchema;
  const profiles = (parsedPayload.data.signingProfiles ?? []) as SigningProfileRecord[];

  const readiness = validateBuildReadiness({
    app,
    platform: request.platform,
    artifactType: request.artifactType,
    mode: request.mode,
    applicationName: request.applicationName,
    applicationIdentifier: request.applicationIdentifier,
    versionName: request.versionName,
    buildNumber: request.buildNumber,
    signingProfiles: profiles,
    signingProfileId: request.signingProfileId,
    compilerVersion: request.compilerVersion,
  });

  if (!readiness.ready && !request.simulatedQueueTest) {
    return NextResponse.json(
      { ok: false, error: "Build readiness validation failed.", readiness },
      { status: 422 },
    );
  }

  const snapshot = createImmutableBuildSnapshot(app, request.projectId, request.sourceRevision);
  const queued = sharedBuildOrchestrator.enqueueBuild({
    request,
    snapshotId: snapshot.id,
    snapshotSha256: snapshot.sha256,
    toolchainVersion: request.platform === "android" ? "Gradle-8.11.1/AGP-8.7.3" : "Xcode-16/Swift-5.10",
  });

  if (!queued.ok) {
    return NextResponse.json({ ok: false, error: queued.error }, { status: 429 });
  }

  // Trigger non-blocking local worker pickup for newly queued jobs
  if (!queued.deduplicated) {
    const workerId = request.platform === "android" ? "local_android_worker" : "local_macos_adapter";
    const signingProfile = profiles.find((p) => p.id === request.signingProfileId);
    queueMicrotask(async () => {
      const claimed = sharedBuildOrchestrator.claimNextJob(workerId, request.platform);
      if (!claimed || !claimed.attempt.leaseToken) return;
      const snapshotApp = JSON.parse(snapshot.sanitizedAppJson) as AppSchema;
      if (request.platform === "android") {
        await runAndroidBuildWorkerAttempt({
          orchestrator: sharedBuildOrchestrator,
          job: claimed.job,
          attemptId: claimed.attempt.id,
          leaseToken: claimed.attempt.leaseToken,
          snapshotApp,
          signingProfile,
        });
      } else {
        await runIOSBuildWorkerAttempt({
          orchestrator: sharedBuildOrchestrator,
          job: claimed.job,
          attemptId: claimed.attempt.id,
          leaseToken: claimed.attempt.leaseToken,
          snapshotApp,
          signingProfile,
        });
      }
    });
  }

  return NextResponse.json(
    {
      ok: true,
      job: queued.job,
      deduplicated: queued.deduplicated,
      readiness,
      snapshotId: snapshot.id,
    },
    { status: 202 },
  );
}
