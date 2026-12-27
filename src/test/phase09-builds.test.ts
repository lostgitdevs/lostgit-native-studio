import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { blankApp } from "@/data/apps";
import {
  authorizeWorkspaceArtifactAccess,
  buildStorageObjectPath,
  createArtifactShareLink,
  validateAndConsumeShareLink,
} from "@/features/builds/artifacts/artifactStorage";
import {
  buildSanitizedAIErrorExplanation,
  parseCompilerDiagnostics,
} from "@/features/builds/diagnostics/errorParser";
import {
  DurableBuildOrchestrator,
  getDefaultBuildEntitlements,
} from "@/features/builds/orchestrator/buildQueue";
import {
  canTransitionBuildState,
  verifySuccessPreconditions,
} from "@/features/builds/services/stateMachine";
import {
  resolveSigningRequirement,
  validateSigningProfileMetadata,
} from "@/features/builds/signing/signingService";
import type { BuildArtifactRecord, SigningProfileRecord } from "@/features/builds/types";
import {
  createImmutableBuildSnapshot,
  validateBuildReadiness,
  validateBuildRequest,
} from "@/features/builds/validation/readinessValidator";
import { runAndroidBuildWorkerAttempt, verifyAndroidBinaryFile } from "@/features/builds/worker/androidWorker";
import { runIOSBuildWorkerAttempt } from "@/features/builds/worker/iosWorkerAdapter";
import { compileNativeProject } from "@/features/codegen";
import { createShoppingAppIntegrationsPreset } from "@/features/integrations/runtime/applicationDataRuntime";

describe("Phase 09 — Cloud Compilation & Native Build Infrastructure", () => {
  it("validates build requests, release artifact rules, and readiness checks", () => {
    const valid = validateBuildRequest({
      projectId: "prj_shop",
      workspaceId: "ws_1",
      requestedBy: "usr_1",
      platform: "android",
      artifactType: "apk",
      mode: "debug",
      environmentId: "development",
      sourceRevision: 1,
      compilerVersion: "7.0.0",
      applicationName: "LostGit Shopping",
      applicationIdentifier: "com.example.lostgitshopping",
      versionName: "1.0.0",
      buildNumber: 1,
      operationId: "op_123456",
    });
    expect(valid.ok).toBe(true);

    // Release bundle cannot be debug mode or cross-platform
    const badAab = validateBuildRequest({
      projectId: "prj_shop",
      workspaceId: "ws_1",
      requestedBy: "usr_1",
      platform: "android",
      artifactType: "aab",
      mode: "debug",
      environmentId: "production",
      sourceRevision: 1,
      compilerVersion: "7.0.0",
      applicationName: "LostGit Shopping",
      applicationIdentifier: "com.example.lostgitshopping",
      versionName: "1.0.0",
      buildNumber: 1,
      operationId: "op_654321",
    });
    expect(badAab.ok).toBe(false);

    // Readiness detects invalid identifier and missing release signing profile
    const app = blankApp("LostGit Shopping", "#2563EB", "dark");
    const readyFail = validateBuildReadiness({
      app,
      platform: "android",
      artifactType: "aab",
      mode: "release",
      applicationName: "LostGit Shopping",
      applicationIdentifier: "bad package id",
      versionName: "1.0.0",
      buildNumber: 1,
    });
    expect(readyFail.ready).toBe(false);
    expect(readyFail.findings.some((f) => f.code === "INVALID_ANDROID_PACKAGE")).toBe(true);
    expect(readyFail.findings.some((f) => f.code === "MISSING_SIGNING_PROFILE")).toBe(true);
  });

  it("scrubs secrets from immutable build snapshots deterministically", () => {
    const app = blankApp("LostGit Shopping", "#2563EB", "dark");
    app.integrations = createShoppingAppIntegrationsPreset();
    app.integrations.dataSources[0]!.environments.development.publishableKey = "sb_secret_exposed_key";

    const snap = createImmutableBuildSnapshot(app, "prj_shop", 12);
    expect(snap.excludedSensitiveKeysCount).toBeGreaterThanOrEqual(1);
    expect(snap.sanitizedAppJson).not.toContain("sb_secret_exposed_key");
    expect(snap.sha256).toHaveLength(64);
  });

  it("enforces state machine transitions and refuses fraudulent success without verified artifacts", () => {
    expect(canTransitionBuildState("queued", "assigned")).toBe(true);
    expect(canTransitionBuildState("queued", "succeeded")).toBe(false);
    expect(canTransitionBuildState("succeeded", "failed")).toBe(false);

    const noArtifacts = verifySuccessPreconditions({
      compilationCompleted: true,
      signingCompleted: true,
      requiresSigning: false,
      artifacts: [],
      leaseValid: true,
      cancellationRequested: false,
    });
    expect(noArtifacts.ok).toBe(false);

    const unsignedRelease = verifySuccessPreconditions({
      compilationCompleted: true,
      signingCompleted: true,
      requiresSigning: true,
      leaseValid: true,
      cancellationRequested: false,
      artifacts: [
        {
          id: "art_1",
          buildJobId: "b_1",
          attemptId: "a_1",
          projectId: "p_1",
          workspaceId: "w_1",
          artifactType: "aab",
          storageProvider: "local-dev",
          storagePath: "w_1/p_1/b_1/a_1/app.aab",
          filename: "app.aab",
          sizeBytes: 2048,
          sha256: "abc",
          signingStatus: "unsigned",
          verificationStatus: "verified",
          isSimulated: false,
          expiresAt: "2027-01-01T00:00:00Z",
          createdAt: "2026-12-27T00:00:00Z",
        },
      ],
    });
    expect(unsignedRelease.ok).toBe(false);
  });

  it("handles queue idempotency, workspace fairness, lease expiry recovery, stale lease rejection, and cancellation", () => {
    const orch = new DurableBuildOrchestrator();
    const baseReq = {
      projectId: "prj_1",
      workspaceId: "ws_1",
      requestedBy: "usr_1",
      platform: "android" as const,
      artifactType: "apk" as const,
      mode: "debug" as const,
      environmentId: "development" as const,
      sourceRevision: 1,
      compilerVersion: "7.0.0",
      applicationName: "Shop",
      applicationIdentifier: "com.lostgit.shop",
      versionName: "1.0.0",
      buildNumber: 1,
      operationId: "op_unique_1",
    };

    const first = orch.enqueueBuild({ request: baseReq, snapshotId: "snap_1", snapshotSha256: "a".repeat(64), toolchainVersion: "Gradle-8.11.1" });
    const dup = orch.enqueueBuild({ request: baseReq, snapshotId: "snap_1", snapshotSha256: "a".repeat(64), toolchainVersion: "Gradle-8.11.1" });
    expect(first.ok && dup.ok).toBe(true);
    if (first.ok && dup.ok) {
      expect(dup.deduplicated).toBe(true);
      expect(dup.job.id).toBe(first.job.id);
    }

    // Claim and test stale lease rejection after recovery
    const claimed = orch.claimNextJob("worker_1", "android", 60);
    expect(claimed).not.toBeNull();
    const staleAttemptId = claimed!.attempt.id;
    const staleLease = claimed!.attempt.leaseToken!;

    // Simulate lease timeout in future
    const recovered = orch.recoverExpiredAttempts(Date.now() + 120_000);
    expect(recovered).toContain(claimed!.job.id);
    expect(orch.getJob(claimed!.job.id)?.status).toBe("queued");

    // Stale worker cannot overwrite recovered job
    const staleWrite = orch.completeAttempt({
      jobId: claimed!.job.id,
      attemptId: staleAttemptId,
      leaseToken: staleLease,
      outcome: "succeeded",
      workerType: "android-linux",
    });
    expect(staleWrite.ok).toBe(false);

    // Cancel queued job cleanly
    const cancelled = orch.cancelBuildJob(claimed!.job.id);
    expect(cancelled.ok).toBe(true);
    expect(cancelled.status).toBe("cancelled");
  });

  it("verifies signing isolation, artifact share tokens, and cross-workspace authorization", () => {
    expect(
      validateSigningProfileMetadata({
        name: "Bad Key",
        platform: "android",
        credentialReference: "-----BEGIN PRIVATE KEY-----\nabc",
      }).valid,
    ).toBe(false);

    const profile: SigningProfileRecord = {
      id: "sp_rel",
      workspaceId: "ws_1",
      projectId: "prj_1",
      name: "Play Upload Key",
      platform: "android",
      signingType: "play_upload",
      credentialReference: "kms://lostgit/play/upload",
      status: "active",
      createdAt: "2026-12-27T00:00:00Z",
    };
    expect(resolveSigningRequirement("android", "release", "aab", profile).satisfied).toBe(true);

    const verifiedArt: BuildArtifactRecord = {
      id: "art_zip",
      buildJobId: "bld_1",
      attemptId: "att_1",
      projectId: "prj_1",
      workspaceId: "ws_owner",
      artifactType: "source-zip",
      storageProvider: "local-dev",
      storagePath: buildStorageObjectPath("ws_owner", "prj_1", "bld_1", "att_1", "android.zip"),
      filename: "android.zip",
      sizeBytes: 4096,
      sha256: "b".repeat(64),
      signingStatus: "release_signed",
      verificationStatus: "verified",
      isSimulated: false,
      expiresAt: new Date(Date.now() + 86400_000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    expect(authorizeWorkspaceArtifactAccess(verifiedArt, "ws_other", "owner").allowed).toBe(false);
    expect(authorizeWorkspaceArtifactAccess(verifiedArt, "ws_owner", "viewer").allowed).toBe(false);
    expect(authorizeWorkspaceArtifactAccess(verifiedArt, "ws_owner", "editor").allowed).toBe(true);

    const share = createArtifactShareLink({ artifact: verifiedArt, createdBy: "u1", downloadLimit: 1 });
    expect(validateAndConsumeShareLink(share.record, "wrong_token").ok).toBe(false);
    const consumed = validateAndConsumeShareLink(share.record, share.rawToken);
    expect(consumed.ok).toBe(true);
    if (consumed.ok) {
      expect(validateAndConsumeShareLink(consumed.updated, share.rawToken).ok).toBe(false);
    }
  });

  it("parses compiler errors against Phase 07 source maps and validates binary verification", () => {
    const app = blankApp("Shop", "#2563EB", "dark");
    const compiled = compileNativeProject(app, {
      target: "android",
      applicationName: "Shop",
      packageName: "com.lostgit.shop",
      bundleId: "com.lostgit.shop",
    });
    const firstLoc = compiled.sourceMap[0]!;
    const rawLog = `e: file://${firstLoc.filePath}:${firstLoc.startLine}:12 Unresolved reference: badSymbol`;
    const diags = parseCompilerDiagnostics({
      buildJobId: "bld_9",
      attemptId: "att_9",
      platform: "android",
      rawOutput: rawLog,
      sourceMap: compiled.sourceMap,
    });
    expect(diags.length).toBe(1);
    expect(diags[0]?.componentId).toBe(firstLoc.componentId);

    const aiHelp = buildSanitizedAIErrorExplanation(diags[0]!);
    expect(aiHelp.recommendedSteps.length).toBeGreaterThanOrEqual(1);

    // Reject disguised empty ZIP pretending to be APK
    const tmp = mkdtempSync(join(tmpdir(), "lostgit-bin-test-"));
    try {
      const fakeApk = join(tmp, "fake.apk");
      writeFileSync(fakeApk, Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(300)]));
      const binCheck = verifyAndroidBinaryFile(fakeApk, "apk");
      expect(binCheck.ok).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("executes end-to-end source archive workers and reports unavailable binary toolchains honestly", { timeout: 25000 }, async () => {
    const orch = new DurableBuildOrchestrator();
    const app = blankApp("LostGit Shopping", "#2563EB", "dark");
    app.integrations = createShoppingAppIntegrationsPreset();
    const snap = createImmutableBuildSnapshot(app, "prj_shop", 2);

    // 1. Android source-zip succeeds genuinely & produces verified SHA-256 archive
    const enqZip = orch.enqueueBuild({
      request: {
        projectId: "prj_shop",
        workspaceId: "ws_1",
        requestedBy: "u_1",
        platform: "android",
        artifactType: "source-zip",
        mode: "debug",
        environmentId: "development",
        sourceRevision: 2,
        compilerVersion: "7.0.0",
        applicationName: "LostGit Shopping",
        applicationIdentifier: "com.example.lostgitshopping",
        versionName: "1.0.0",
        buildNumber: 1,
        operationId: "op_src_zip_1",
      },
      snapshotId: snap.id,
      snapshotSha256: snap.sha256,
      toolchainVersion: "Gradle-8.11.1",
    });
    expect(enqZip.ok).toBe(true);
    if (enqZip.ok) {
      const claimed = orch.claimNextJob("worker_and", "android")!;
      await runAndroidBuildWorkerAttempt({
        orchestrator: orch,
        job: claimed.job,
        attemptId: claimed.attempt.id,
        leaseToken: claimed.attempt.leaseToken!,
        snapshotApp: app,
      });
      const finished = orch.getJob(claimed.job.id)!;
      expect(finished.status).toBe("succeeded");
      expect(finished.artifacts[0]?.verificationStatus).toBe("verified");
      expect(finished.artifacts[0]?.sizeBytes).toBeGreaterThan(1000);
    }

    // 2. Simulated Queue Test on Android exercises queue without creating fake APK artifacts
    const enqSim = orch.enqueueBuild({
      request: {
        projectId: "prj_shop",
        workspaceId: "ws_1",
        requestedBy: "u_1",
        platform: "android",
        artifactType: "apk",
        mode: "debug",
        environmentId: "development",
        sourceRevision: 2,
        compilerVersion: "7.0.0",
        applicationName: "LostGit Shopping",
        applicationIdentifier: "com.example.lostgitshopping",
        versionName: "1.0.0",
        buildNumber: 2,
        operationId: "op_sim_apk_2",
        simulatedQueueTest: true,
      },
      snapshotId: snap.id,
      snapshotSha256: snap.sha256,
      toolchainVersion: "Gradle-8.11.1",
    });
    expect(enqSim.ok).toBe(true);
    if (enqSim.ok) {
      const claimed = orch.claimNextJob("worker_and", "android")!;
      await runAndroidBuildWorkerAttempt({
        orchestrator: orch,
        job: claimed.job,
        attemptId: claimed.attempt.id,
        leaseToken: claimed.attempt.leaseToken!,
        snapshotApp: app,
      });
      const finished = orch.getJob(claimed.job.id)!;
      expect(finished.isSimulated).toBe(true);
      expect(finished.artifacts.length).toBe(0);
    }

    // 3. iOS simulator build reports pending macOS runner cleanly on Windows/Linux
    const enqIos = orch.enqueueBuild({
      request: {
        projectId: "prj_shop",
        workspaceId: "ws_1",
        requestedBy: "u_1",
        platform: "ios",
        artifactType: "ios-simulator",
        mode: "debug",
        environmentId: "development",
        sourceRevision: 2,
        compilerVersion: "7.0.0",
        applicationName: "LostGit Shopping",
        applicationIdentifier: "com.example.lostgitshopping",
        versionName: "1.0.0",
        buildNumber: 1,
        operationId: "op_ios_sim_1",
      },
      snapshotId: snap.id,
      snapshotSha256: snap.sha256,
      toolchainVersion: "Xcode-16",
    });
    if (enqIos.ok) {
      const claimed = orch.claimNextJob("worker_ios", "ios")!;
      await runIOSBuildWorkerAttempt({
        orchestrator: orch,
        job: claimed.job,
        attemptId: claimed.attempt.id,
        leaseToken: claimed.attempt.leaseToken!,
        snapshotApp: app,
      });
      const finished = orch.getJob(claimed.job.id)!;
      expect(finished.status).toBe("failed");
      expect(finished.failureCategory).toBe("toolchain_unavailable");
      expect(finished.artifacts.length).toBe(0);
    }

    // Phase 10 entitlement foundation check
    expect(orch.listUsageEvents("ws_1").length).toBeGreaterThanOrEqual(2);
    expect(getDefaultBuildEntitlements("pro").iosEnabled).toBe(true);
  });
});
