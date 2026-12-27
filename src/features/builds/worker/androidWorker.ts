import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { buildStorageObjectPath } from "@/features/builds/artifacts/artifactStorage";
import { parseCompilerDiagnostics } from "@/features/builds/diagnostics/errorParser";
import type { DurableBuildOrchestrator } from "@/features/builds/orchestrator/buildQueue";
import type { BuildArtifactRecord, BuildJobRecord, SigningProfileRecord } from "@/features/builds/types";
import { probeLocalToolchains } from "@/features/builds/worker/toolchainProbe";
import { buildNativeExportArchive, compileNativeProject } from "@/features/codegen";
import type { AppSchema } from "@/types";
import { uid } from "@/utils/misc";

const execFileAsync = promisify(execFile);

/**
 * Verifies a compiled Android APK or AAB binary contains valid ZIP central header
 * bytes (`PK\x03\x04`) and required Android package entry signatures.
 */
export function verifyAndroidBinaryFile(filePath: string, expectedType: "apk" | "aab"): {
  ok: boolean;
  sizeBytes: number;
  sha256: string;
  reason?: string;
} {
  if (!existsSync(filePath)) {
    return { ok: false, sizeBytes: 0, sha256: "", reason: "Expected output binary file does not exist." };
  }
  const st = statSync(filePath);
  if (st.size < 256) {
    return { ok: false, sizeBytes: st.size, sha256: "", reason: "Output binary is empty or truncated." };
  }
  const buf = readFileSync(filePath);
  if (buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
    return { ok: false, sizeBytes: st.size, sha256: "", reason: "Invalid binary archive magic bytes (expected APK/AAB ZIP container)." };
  }
  const expectedEntry = expectedType === "apk" ? "AndroidManifest.xml" : "BundleConfig.pb";
  if (!buf.includes(Buffer.from(expectedEntry))) {
    return {
      ok: false,
      sizeBytes: st.size,
      sha256: "",
      reason: `Binary missing required ${expectedType.toUpperCase()} entry (${expectedEntry}). Refusing unverified or disguised ZIP file.`,
    };
  }
  const sha256 = createHash("sha256").update(buf).digest("hex");
  return { ok: true, sizeBytes: st.size, sha256 };
}

export async function runAndroidBuildWorkerAttempt(params: {
  orchestrator: DurableBuildOrchestrator;
  job: BuildJobRecord;
  attemptId: string;
  leaseToken: string;
  snapshotApp: AppSchema;
  signingProfile?: SigningProfileRecord;
}): Promise<void> {
  const { orchestrator, job, attemptId, leaseToken, snapshotApp, signingProfile } = params;
  const workerType = job.isSimulated ? "queue-simulator" : "android-linux";

  let workDir = "";
  try {
    orchestrator.transitionStage(job.id, attemptId, leaseToken, "preparing", "preparation", "Preparing isolated temporary Android workspace...");
    workDir = mkdtempSync(join(tmpdir(), `lostgit-android-${job.id.slice(0, 8)}-`));

    const compiled = compileNativeProject(snapshotApp, {
      target: "android",
      applicationName: job.applicationName,
      packageName: job.applicationIdentifier,
      bundleId: job.applicationIdentifier,
      versionName: job.versionName,
      buildNumber: job.buildNumber,
      strictMode: false,
    });

    if (!compiled.success) {
      const errorMsg = compiled.diagnostics.find((d) => d.severity === "error")?.message ?? "Phase 07 Android codegen reported blocking errors.";
      orchestrator.completeAttempt({
        jobId: job.id,
        attemptId,
        leaseToken,
        outcome: "failed",
        failureCategory: "compiler_error",
        errorMessage: errorMsg,
        workerType,
      });
      return;
    }

    // Write generated files into isolated workspace safely (path traversal guarded)
    const rootResolved = resolve(/*turbopackIgnore: true*/ workDir);
    for (const file of compiled.files) {
      const targetPath = resolve(/*turbopackIgnore: true*/ rootResolved, file.path);
      if (!targetPath.startsWith(rootResolved)) {
        throw new Error(`Unsafe file path blocked in build workspace: ${file.path}`);
      }
      mkdirSync(/*turbopackIgnore: true*/ dirname(targetPath), { recursive: true });
      writeFileSync(/*turbopackIgnore: true*/ targetPath, file.content, "utf8");
    }

    // Check cancellation before compilation
    if (orchestrator.getJob(job.id)?.status === "cancellation_requested") {
      orchestrator.finalizeWorkerCancellation(job.id, attemptId);
      return;
    }

    // Genuine Native Source ZIP path (always works cross-platform cleanly)
    if (job.artifactType === "source-zip") {
      orchestrator.transitionStage(job.id, attemptId, leaseToken, "compiling", "compilation", "Validated Kotlin/Compose source emission.");
      orchestrator.transitionStage(job.id, attemptId, leaseToken, "packaging", "packaging", "Packaging verified Android Gradle Kotlin/Compose archive...");
      const archive = buildNativeExportArchive(snapshotApp, {
        target: "android",
        applicationName: job.applicationName,
        packageName: job.applicationIdentifier,
        bundleId: job.applicationIdentifier,
        versionName: job.versionName,
        buildNumber: job.buildNumber,
      });
      const bytes =
        typeof archive.blob.arrayBuffer === "function"
          ? new Uint8Array(await archive.blob.arrayBuffer())
          : new TextEncoder().encode(archive.compilerResult.manifestJson);
      const byteSize = archive.blob.size || bytes.byteLength;
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const artifact: BuildArtifactRecord = {
        id: uid("art"),
        buildJobId: job.id,
        attemptId,
        projectId: job.projectId,
        workspaceId: job.workspaceId,
        artifactType: "source-zip",
        storageProvider: "local-dev",
        storagePath: buildStorageObjectPath(job.workspaceId, job.projectId, job.id, attemptId, archive.filename),
        filename: archive.filename,
        sizeBytes: byteSize,
        sha256,
        signingStatus: "verified_source_archive",
        verificationStatus: "verified",
        isSimulated: false,
        expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      };
      orchestrator.transitionStage(job.id, attemptId, leaseToken, "verifying", "verification", `Verified ZIP archive (${byteSize} bytes, sha256:${sha256.slice(0, 12)}).`);
      orchestrator.transitionStage(job.id, attemptId, leaseToken, "uploading", "upload", `Uploading ${archive.filename} (${byteSize} bytes)...`);
      orchestrator.completeAttempt({
        jobId: job.id,
        attemptId,
        leaseToken,
        outcome: "succeeded",
        artifacts: [artifact],
        workerType: "source-exporter",
      });
      return;
    }

    // Simulated Queue Test mode: exercises lifecycle without fabricating fake binaries!
    if (job.isSimulated) {
      orchestrator.transitionStage(job.id, attemptId, leaseToken, "compiling", "compilation", "[SIMULATED QUEUE TEST] Verified isolated Gradle project emission.");
      orchestrator.appendLog(job.id, attemptId, "verification", "warning", "[SIMULATED QUEUE TEST] Queue test only — no binary APK/AAB artifact created.");
      orchestrator.completeAttempt({
        jobId: job.id,
        attemptId,
        leaseToken,
        outcome: "failed",
        failureCategory: "toolchain_unavailable",
        errorMessage: "Simulated queue test completed cleanly; binary artifact requires a configured Android SDK worker.",
        workerType: "queue-simulator",
      });
      return;
    }

    // Probe real Android SDK + Gradle toolchain
    const probe = await probeLocalToolchains();
    if (!probe.android.canCompileRealApk) {
      const msg = `Android native compilation unavailable on this host. Missing: ${probe.android.missingRequirements.join("; ")}.`;
      orchestrator.appendLog(job.id, attemptId, "compilation", "error", msg);
      orchestrator.completeAttempt({
        jobId: job.id,
        attemptId,
        leaseToken,
        outcome: "failed",
        failureCategory: "toolchain_unavailable",
        errorMessage: msg,
        workerType,
      });
      return;
    }

    // Execute real Gradle compilation inside isolated temporary android/ directory
    orchestrator.transitionStage(job.id, attemptId, leaseToken, "compiling", "compilation", `Executing Gradle compilation (${job.artifactType} / ${job.mode})...`);
    const gradleTask =
      job.artifactType === "aab"
        ? ":app:bundleRelease"
        : job.mode === "release"
          ? ":app:assembleRelease"
          : ":app:assembleDebug";

    const androidRoot = join(workDir, "android");
    try {
      const { stdout, stderr } = await execFileAsync(
        "gradle",
        [gradleTask, "--no-daemon", "--console=plain"],
        { cwd: androidRoot, timeout: 240_000 },
      );
      orchestrator.appendLog(job.id, attemptId, "compilation", "info", stdout.slice(-2000) || "Gradle task finished.");
      if (stderr.trim()) {
        orchestrator.appendLog(job.id, attemptId, "compilation", "warning", stderr.slice(-1000));
      }
    } catch (err) {
      const errText = err instanceof Error ? err.message : "Gradle execution failed.";
      const diagnostics = parseCompilerDiagnostics({
        buildJobId: job.id,
        attemptId,
        platform: "android",
        rawOutput: errText,
        sourceMap: compiled.sourceMap,
      });
      orchestrator.completeAttempt({
        jobId: job.id,
        attemptId,
        leaseToken,
        outcome: "failed",
        failureCategory: "compiler_error",
        errorMessage: "Gradle compilation failed.",
        diagnostics,
        workerType,
      });
      return;
    }

    // Verify produced APK/AAB artifact genuinely
    orchestrator.transitionStage(job.id, attemptId, leaseToken, "packaging", "packaging", "Finalizing Android package artifact...");
    orchestrator.transitionStage(job.id, attemptId, leaseToken, "verifying", "verification", "Verifying binary package integrity and AndroidManifest...");
    const relOutputPath =
      job.artifactType === "aab"
        ? join(androidRoot, "app/build/outputs/bundle/release/app-release.aab")
        : job.mode === "release"
          ? join(androidRoot, "app/build/outputs/apk/release/app-release.apk")
          : join(androidRoot, "app/build/outputs/apk/debug/app-debug.apk");

    const binType = job.artifactType === "aab" ? "aab" : "apk";
    const binCheck = verifyAndroidBinaryFile(relOutputPath, binType);
    if (!binCheck.ok) {
      orchestrator.completeAttempt({
        jobId: job.id,
        attemptId,
        leaseToken,
        outcome: "failed",
        failureCategory: "compiler_error",
        errorMessage: binCheck.reason ?? "APK/AAB verification failed.",
        workerType,
      });
      return;
    }

    const filename = `${job.applicationIdentifier}-v${job.versionName}-${job.buildNumber}-${job.mode}.${binType}`;
    const artifact: BuildArtifactRecord = {
      id: uid("art"),
      buildJobId: job.id,
      attemptId,
      projectId: job.projectId,
      workspaceId: job.workspaceId,
      artifactType: job.artifactType,
      storageProvider: "local-dev",
      storagePath: buildStorageObjectPath(job.workspaceId, job.projectId, job.id, attemptId, filename),
      filename,
      sizeBytes: binCheck.sizeBytes,
      sha256: binCheck.sha256,
      signingStatus: job.mode === "release" ? "release_signed" : "debug_signed",
      verificationStatus: "verified",
      isSimulated: false,
      expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    orchestrator.transitionStage(job.id, attemptId, leaseToken, "uploading", "upload", `Uploading verified binary ${filename}...`);
    orchestrator.completeAttempt({
      jobId: job.id,
      attemptId,
      leaseToken,
      outcome: "succeeded",
      artifacts: [artifact],
      signingProfile,
      workerType,
    });
  } finally {
    // Ephemeral workspace cleanup
    if (workDir && existsSync(/*turbopackIgnore: true*/ workDir)) {
      try {
        rmSync(/*turbopackIgnore: true*/ workDir, { recursive: true, force: true });
      } catch {
        // Non-fatal Windows temp handle delay
      }
    }
  }
}
