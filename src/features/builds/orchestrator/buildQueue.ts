import {
  validateAndConsumeShareLink,
} from "@/features/builds/artifacts/artifactStorage";
import { sha256Hex } from "@/features/builds/services/hash";
import {
  assertValidBuildTransition,
  TERMINAL_BUILD_STATES,
  verifySuccessPreconditions,
} from "@/features/builds/services/stateMachine";
import { resolveSigningRequirement } from "@/features/builds/signing/signingService";
import type {
  ArtifactShareLinkRecord,
  BuildArtifactRecord,
  BuildAttemptRecord,
  BuildDiagnosticRecord,
  BuildEntitlements,
  BuildEventLog,
  BuildFailureCategory,
  BuildJobRecord,
  BuildLifecycleStatus,
  BuildLogStage,
  BuildManifest,
  BuildPlatform,
  BuildRequest,
  BuildUsageRecord,
  BuildWorkerRecord,
  SigningProfileRecord,
} from "@/features/builds/types";
import { redactStringSecrets } from "@/features/integrations/security/redaction";
import { uid } from "@/utils/misc";

const NON_RETRYABLE_FAILURES = new Set<BuildFailureCategory>([
  "configuration_error",
  "compiler_error",
  "signing_error",
  "toolchain_unavailable",
  "cancelled",
]);

export function getDefaultBuildEntitlements(
  planTier: BuildEntitlements["planTier"] = "free",
  usedMinutes = 0,
): BuildEntitlements {
  const limits: Record<BuildEntitlements["planTier"], Omit<BuildEntitlements, "monthlyBuildMinutesUsed">> = {
    free: {
      planTier: "free",
      monthlyBuildMinutesLimit: 60,
      maxConcurrentBuilds: 1,
      maxQueuedBuilds: 2,
      androidEnabled: true,
      iosEnabled: false,
      releaseSigningEnabled: false,
      artifactRetentionDays: 3,
    },
    pro: {
      planTier: "pro",
      monthlyBuildMinutesLimit: 500,
      maxConcurrentBuilds: 2,
      maxQueuedBuilds: 8,
      androidEnabled: true,
      iosEnabled: true,
      releaseSigningEnabled: true,
      artifactRetentionDays: 14,
    },
    team: {
      planTier: "team",
      monthlyBuildMinutesLimit: 2000,
      maxConcurrentBuilds: 4,
      maxQueuedBuilds: 20,
      androidEnabled: true,
      iosEnabled: true,
      releaseSigningEnabled: true,
      artifactRetentionDays: 30,
    },
    enterprise: {
      planTier: "enterprise",
      monthlyBuildMinutesLimit: 10000,
      maxConcurrentBuilds: 10,
      maxQueuedBuilds: 50,
      androidEnabled: true,
      iosEnabled: true,
      releaseSigningEnabled: true,
      artifactRetentionDays: 90,
    },
  };
  return { ...limits[planTier], monthlyBuildMinutesUsed: usedMinutes };
}

export class DurableBuildOrchestrator {
  private jobs = new Map<string, BuildJobRecord>();
  private attempts = new Map<string, BuildAttemptRecord>();
  private workers = new Map<string, BuildWorkerRecord>();
  private usageByAttempt = new Map<string, BuildUsageRecord>();
  private operationIndex = new Map<string, string>();
  private shareLinksByTokenHash = new Map<string, ArtifactShareLinkRecord>();

  public registerWorker(worker: BuildWorkerRecord): void {
    this.workers.set(worker.id, { ...worker, lastHeartbeatAt: new Date().toISOString() });
  }

  public listWorkers(): BuildWorkerRecord[] {
    return Array.from(this.workers.values());
  }

  public listJobs(projectId?: string): BuildJobRecord[] {
    const all = Array.from(this.jobs.values()).sort(
      (a, b) => new Date(b.queuedAt).getTime() - new Date(a.queuedAt).getTime(),
    );
    return projectId ? all.filter((j) => j.projectId === projectId) : all;
  }

  public getJob(buildJobId: string): BuildJobRecord | undefined {
    return this.jobs.get(buildJobId);
  }

  public findArtifact(buildJobId: string, artifactId?: string): BuildArtifactRecord | undefined {
    const job = this.jobs.get(buildJobId);
    if (!job || job.artifacts.length === 0) return undefined;
    if (!artifactId) return job.artifacts[0];
    return job.artifacts.find((art) => art.id === artifactId);
  }

  public registerShareLink(record: ArtifactShareLinkRecord): void {
    this.shareLinksByTokenHash.set(record.tokenDigest, record);
  }

  public consumeRegisteredShareLink(
    artifactId: string,
    rawToken: string,
  ): { ok: true; link: ArtifactShareLinkRecord } | { ok: false; reason: string; status: 403 | 404 | 410 } {
    const digest = sha256Hex(rawToken);
    const link = this.shareLinksByTokenHash.get(digest);
    if (!link || link.artifactId !== artifactId) {
      return { ok: false, reason: "Share link not found for artifact.", status: 404 };
    }
    const check = validateAndConsumeShareLink(link, rawToken);
    if (!check.ok) {
      const status = check.reason.includes("expired") || check.reason.includes("limit") ? 410 : 403;
      return { ok: false, reason: check.reason, status };
    }
    this.shareLinksByTokenHash.set(digest, check.updated);
    return { ok: true, link: check.updated };
  }

  public listUsageEvents(workspaceId?: string): BuildUsageRecord[] {
    const all = Array.from(this.usageByAttempt.values());
    return workspaceId ? all.filter((u) => u.workspaceId === workspaceId) : all;
  }

  public enqueueBuild(params: {
    request: BuildRequest;
    snapshotId: string;
    snapshotSha256: string;
    toolchainVersion: string;
    entitlements?: BuildEntitlements;
    priority?: number;
  }): { ok: true; job: BuildJobRecord; deduplicated: boolean } | { ok: false; error: string } {
    const opKey = `${params.request.projectId}:${params.request.operationId}`;
    const existingId = this.operationIndex.get(opKey);
    if (existingId) {
      const existing = this.jobs.get(existingId);
      if (existing) {
        return { ok: true, job: existing, deduplicated: true };
      }
    }

    const wsJobs = Array.from(this.jobs.values()).filter((j) => j.workspaceId === params.request.workspaceId);
    const activeOrQueued = wsJobs.filter((j) => !TERMINAL_BUILD_STATES.has(j.status));
    const maxPending = params.entitlements?.maxQueuedBuilds ?? 4;
    if (activeOrQueued.length >= maxPending) {
      return {
        ok: false,
        error: `Workspace pending/active build limit (${maxPending}) reached. Wait for existing builds or cancel a queued job.`,
      };
    }

    const buildId = uid("bld");
    const now = new Date().toISOString();
    const manifest: BuildManifest = {
      buildId,
      projectId: params.request.projectId,
      workspaceId: params.request.workspaceId,
      sourceRevision: params.request.sourceRevision,
      sourceSha256: params.snapshotSha256,
      targetPlatform: params.request.platform,
      artifactType: params.request.artifactType,
      mode: params.request.mode,
      applicationIdentifier: params.request.applicationIdentifier,
      applicationName: params.request.applicationName,
      versionName: params.request.versionName,
      buildNumber: params.request.buildNumber,
      compilerVersion: params.request.compilerVersion,
      toolchainVersion: params.toolchainVersion,
      sourceArtifactReference: params.snapshotId,
      assetManifestReference: `assets_${params.request.projectId}_r${params.request.sourceRevision}`,
      environmentReference: params.request.environmentId,
      signingProfileId: params.request.signingProfileId,
      createdAt: now,
    };

    const job: BuildJobRecord = {
      id: buildId,
      operationId: params.request.operationId,
      workspaceId: params.request.workspaceId,
      projectId: params.request.projectId,
      requestedBy: params.request.requestedBy,
      platform: params.request.platform,
      artifactType: params.request.artifactType,
      mode: params.request.mode,
      environmentId: params.request.environmentId,
      applicationName: params.request.applicationName,
      applicationIdentifier: params.request.applicationIdentifier,
      versionName: params.request.versionName,
      buildNumber: params.request.buildNumber,
      sourceRevision: params.request.sourceRevision,
      sourceSnapshotId: params.snapshotId,
      manifest,
      status: "queued",
      priority: params.priority ?? 10,
      attemptCount: 0,
      maxAttempts: 3,
      isSimulated: Boolean(params.request.simulatedQueueTest),
      durationMs: 0,
      queuedAt: now,
      startedAt: null,
      completedAt: null,
      logs: [
        {
          id: uid("log"),
          buildJobId: buildId,
          attemptId: "pending",
          sequenceNumber: 1,
          timestamp: now,
          stage: "queue",
          severity: "info",
          message: params.request.simulatedQueueTest
            ? `[SIMULATED QUEUE TEST] Queued ${params.request.platform.toUpperCase()} ${params.request.artifactType} verification job.`
            : `Queued immutable snapshot ${params.snapshotId} (${params.request.platform.toUpperCase()} ${params.request.artifactType}).`,
        },
      ],
      diagnostics: [],
      artifacts: [],
    };

    this.jobs.set(buildId, job);
    this.operationIndex.set(opKey, buildId);
    return { ok: true, job, deduplicated: false };
  }

  /**
   * Fair workspace-aware FIFO + priority job claiming with lease token issuance.
   */
  public claimNextJob(
    workerId: string,
    platform: BuildPlatform,
    leaseSeconds = 300,
    maxWorkspaceConcurrent = 2,
  ): { job: BuildJobRecord; attempt: BuildAttemptRecord } | null {
    const activePerWorkspace = new Map<string, number>();
    for (const j of this.jobs.values()) {
      if (j.platform === platform && !TERMINAL_BUILD_STATES.has(j.status) && j.status !== "queued") {
        activePerWorkspace.set(j.workspaceId, (activePerWorkspace.get(j.workspaceId) ?? 0) + 1);
      }
    }

    const candidates = Array.from(this.jobs.values())
      .filter((j) => j.platform === platform && j.status === "queued")
      .filter((j) => (activePerWorkspace.get(j.workspaceId) ?? 0) < maxWorkspaceConcurrent)
      .sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return new Date(a.queuedAt).getTime() - new Date(b.queuedAt).getTime();
      });

    const target = candidates[0];
    if (!target) return null;

    assertValidBuildTransition(target.status, "assigned");
    const now = Date.now();
    target.status = "assigned";
    target.attemptCount += 1;
    target.startedAt = target.startedAt ?? new Date(now).toISOString();

    const leaseToken = sha256Hex(`${target.id}:${target.attemptCount}:${workerId}:${now}:${Math.random()}`).slice(0, 32);
    const attempt: BuildAttemptRecord = {
      id: uid("att"),
      buildJobId: target.id,
      attemptNumber: target.attemptCount,
      workerId,
      leaseToken,
      leaseExpiresAt: new Date(now + leaseSeconds * 1000).toISOString(),
      heartbeatAt: new Date(now).toISOString(),
      status: "assigned",
      startedAt: new Date(now).toISOString(),
      completedAt: null,
    };

    this.attempts.set(attempt.id, attempt);
    this.appendLog(target.id, attempt.id, "assignment", "info", `Claimed by worker ${workerId} (attempt #${attempt.attemptNumber}).`);
    return { job: target, attempt };
  }

  public isAttemptLeaseValid(attemptId: string, leaseToken: string, nowMs = Date.now()): boolean {
    const att = this.attempts.get(attemptId);
    if (!att || att.leaseToken !== leaseToken || att.completedAt !== null) return false;
    if (!att.leaseExpiresAt) return false;
    return new Date(att.leaseExpiresAt).getTime() > nowMs;
  }

  public heartbeatAttempt(attemptId: string, leaseToken: string, extendSeconds = 300): boolean {
    if (!this.isAttemptLeaseValid(attemptId, leaseToken)) return false;
    const att = this.attempts.get(attemptId)!;
    const now = Date.now();
    att.heartbeatAt = new Date(now).toISOString();
    att.leaseExpiresAt = new Date(now + extendSeconds * 1000).toISOString();
    return true;
  }

  public transitionStage(
    jobId: string,
    attemptId: string,
    leaseToken: string,
    nextStatus: BuildLifecycleStatus,
    stage: BuildLogStage,
    logMessage?: string,
  ): boolean {
    if (!this.isAttemptLeaseValid(attemptId, leaseToken)) return false;
    const job = this.jobs.get(jobId);
    const att = this.attempts.get(attemptId);
    if (!job || !att) return false;
    if (job.status === "cancellation_requested") return false;
    assertValidBuildTransition(job.status, nextStatus);
    job.status = nextStatus;
    att.status = nextStatus;
    if (logMessage) {
      this.appendLog(jobId, attemptId, stage, "info", logMessage);
    }
    return true;
  }

  public appendLog(
    jobId: string,
    attemptId: string,
    stage: BuildLogStage,
    severity: BuildEventLog["severity"],
    message: string,
  ): void {
    const job = this.jobs.get(jobId);
    if (!job) return;
    const cleanMsg = redactStringSecrets(message);
    job.logs.push({
      id: uid("log"),
      buildJobId: jobId,
      attemptId,
      sequenceNumber: job.logs.length + 1,
      timestamp: new Date().toISOString(),
      stage,
      severity,
      message: cleanMsg,
    });
  }

  public completeAttempt(params: {
    jobId: string;
    attemptId: string;
    leaseToken: string;
    outcome: "succeeded" | "failed" | "infrastructure_failed";
    artifacts?: BuildArtifactRecord[];
    diagnostics?: BuildDiagnosticRecord[];
    failureCategory?: BuildFailureCategory;
    errorMessage?: string;
    signingProfile?: SigningProfileRecord;
    workerType: string;
  }): { ok: boolean; reason?: string } {
    const job = this.jobs.get(params.jobId);
    const att = this.attempts.get(params.attemptId);
    if (!job || !att) return { ok: false, reason: "Unknown job or attempt." };

    const leaseValid = this.isAttemptLeaseValid(params.attemptId, params.leaseToken);
    if (!leaseValid) {
      return { ok: false, reason: "Stale worker lease rejected; newer attempt or timeout already closed this lease." };
    }

    const nowIso = new Date().toISOString();
    att.completedAt = nowIso;
    job.diagnostics = [...job.diagnostics, ...(params.diagnostics ?? [])];

    if (params.outcome === "succeeded") {
      const signingReq = resolveSigningRequirement(job.platform, job.mode, job.artifactType, params.signingProfile);
      const verified = verifySuccessPreconditions({
        compilationCompleted: true,
        signingCompleted: signingReq.satisfied,
        requiresSigning: signingReq.required,
        artifacts: params.artifacts ?? [],
        leaseValid,
        cancellationRequested: job.status === "cancellation_requested" || job.status === "cancelled",
      });
      if (!verified.ok) {
        job.status = "failed";
        att.status = "failed";
        job.failureCategory = "signing_error";
        job.errorMessage = verified.reason;
        job.completedAt = nowIso;
        this.appendLog(job.id, att.id, "verification", "error", verified.reason);
        this.recordUsage(job, att, params.workerType, 0, "failed");
        return { ok: false, reason: verified.reason };
      }

      job.artifacts = params.artifacts ?? [];
      job.status = "succeeded";
      att.status = "succeeded";
      job.completedAt = nowIso;
      job.durationMs = Math.max(1, Date.now() - new Date(att.startedAt).getTime());
      this.appendLog(job.id, att.id, "completion", "success", `Build completed with ${job.artifacts.length} verified artifact(s).`);
      const totalBytes = job.artifacts.reduce((acc, a) => acc + a.sizeBytes, 0);
      this.recordUsage(job, att, params.workerType, totalBytes, "succeeded");
      return { ok: true };
    }

    const cat = params.failureCategory ?? (params.outcome === "infrastructure_failed" ? "infrastructure_error" : "compiler_error");
    att.status = params.outcome;
    att.failureCategory = cat;
    job.failureCategory = cat;
    job.errorMessage = redactStringSecrets(params.errorMessage ?? "Build failed.");
    job.durationMs = Math.max(1, Date.now() - new Date(att.startedAt).getTime());

    // Bounded automatic retry ONLY for eligible transient infrastructure failures
    if (!NON_RETRYABLE_FAILURES.has(cat) && job.attemptCount < job.maxAttempts) {
      job.status = "queued";
      this.appendLog(job.id, att.id, "completion", "warning", `Transient failure (${cat}); re-queued automatically (attempt ${job.attemptCount}/${job.maxAttempts}).`);
    } else {
      job.status = params.outcome;
      job.completedAt = nowIso;
      this.appendLog(job.id, att.id, "completion", "error", job.errorMessage);
    }

    this.recordUsage(job, att, params.workerType, 0, params.outcome);
    return { ok: true };
  }

  public cancelBuildJob(jobId: string): { ok: boolean; status?: BuildLifecycleStatus; reason?: string } {
    const job = this.jobs.get(jobId);
    if (!job) return { ok: false, reason: "Build job not found." };
    if (TERMINAL_BUILD_STATES.has(job.status)) {
      return { ok: false, reason: `Cannot cancel build already in terminal state "${job.status}".` };
    }

    if (job.status === "queued" || job.status === "draft" || job.status === "validating") {
      job.status = "cancelled";
      job.failureCategory = "cancelled";
      job.completedAt = new Date().toISOString();
      this.appendLog(job.id, "cancelled", "completion", "warning", "Queued build cancelled by user before worker assignment.");
      return { ok: true, status: "cancelled" };
    }

    job.status = "cancellation_requested";
    this.appendLog(job.id, "active", "completion", "warning", "Cancellation requested; worker terminating active processes.");
    return { ok: true, status: "cancellation_requested" };
  }

  public finalizeWorkerCancellation(jobId: string, attemptId: string): void {
    const job = this.jobs.get(jobId);
    const att = this.attempts.get(attemptId);
    if (!job || !att) return;
    att.status = "cancelled";
    att.completedAt = new Date().toISOString();
    job.status = "cancelled";
    job.failureCategory = "cancelled";
    job.completedAt = att.completedAt;
    this.appendLog(job.id, att.id, "completion", "warning", "Active worker terminated cleanly; temporary workspace destroyed.");
    this.recordUsage(job, att, "cancelled", 0, "cancelled");
  }

  /**
   * Orphaned job recovery when a worker stops sending heartbeats past lease expiry.
   */
  public recoverExpiredAttempts(nowMs = Date.now()): string[] {
    const recoveredJobIds: string[] = [];
    for (const att of this.attempts.values()) {
      if (att.completedAt !== null || !att.leaseExpiresAt) continue;
      if (new Date(att.leaseExpiresAt).getTime() <= nowMs) {
        att.completedAt = new Date(nowMs).toISOString();
        att.status = "infrastructure_failed";
        att.failureCategory = "infrastructure_error";
        const job = this.jobs.get(att.buildJobId);
        if (job && !TERMINAL_BUILD_STATES.has(job.status)) {
          if (job.attemptCount < job.maxAttempts) {
            job.status = "queued";
            this.appendLog(job.id, att.id, "queue", "warning", `Worker lease expired; orphaned job recovered and re-queued.`);
          } else {
            job.status = "infrastructure_failed";
            job.completedAt = new Date(nowMs).toISOString();
            job.errorMessage = "Worker lease expired after maximum retry attempts.";
            this.appendLog(job.id, att.id, "completion", "error", job.errorMessage);
          }
          recoveredJobIds.push(job.id);
        }
      }
    }
    return recoveredJobIds;
  }

  private recordUsage(
    job: BuildJobRecord,
    attempt: BuildAttemptRecord,
    workerType: string,
    artifactBytes: number,
    status: BuildUsageRecord["status"],
  ): void {
    if (this.usageByAttempt.has(attempt.id)) return;
    const durationSec = Math.max(1, Math.round((Date.now() - new Date(attempt.startedAt).getTime()) / 1000));
    this.usageByAttempt.set(attempt.id, {
      id: uid("usg"),
      workspaceId: job.workspaceId,
      projectId: job.projectId,
      buildJobId: job.id,
      attemptId: attempt.id,
      workerType,
      platform: job.platform,
      executionDurationSeconds: durationSec,
      artifactBytes,
      status,
      billableEligible: !job.isSimulated && status !== "infrastructure_failed",
      createdAt: new Date().toISOString(),
    });
  }
}

export const sharedBuildOrchestrator = new DurableBuildOrchestrator();
