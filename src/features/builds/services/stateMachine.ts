import type { BuildArtifactRecord, BuildLifecycleStatus } from "@/features/builds/types";

const ALLOWED_TRANSITIONS: Record<BuildLifecycleStatus, readonly BuildLifecycleStatus[]> = {
  draft: ["validating", "cancelled"],
  validating: ["queued", "failed", "cancelled"],
  queued: ["assigned", "cancellation_requested", "cancelled", "timed_out"],
  assigned: ["preparing", "queued", "cancellation_requested", "cancelled", "infrastructure_failed"],
  preparing: ["compiling", "failed", "cancellation_requested", "timed_out", "infrastructure_failed"],
  compiling: ["testing", "signing", "packaging", "failed", "cancellation_requested", "timed_out", "infrastructure_failed"],
  testing: ["signing", "packaging", "failed", "cancellation_requested", "timed_out", "infrastructure_failed"],
  signing: ["packaging", "verifying", "failed", "cancellation_requested", "infrastructure_failed"],
  packaging: ["verifying", "failed", "cancellation_requested", "infrastructure_failed"],
  verifying: ["uploading", "failed", "infrastructure_failed"],
  uploading: ["succeeded", "failed", "infrastructure_failed"],
  cancellation_requested: ["cancelled", "failed", "timed_out"],
  succeeded: [],
  failed: ["queued"],
  cancelled: [],
  timed_out: ["queued"],
  infrastructure_failed: ["queued"],
};

export const TERMINAL_BUILD_STATES = new Set<BuildLifecycleStatus>([
  "succeeded",
  "failed",
  "cancelled",
  "timed_out",
  "infrastructure_failed",
]);

export function canTransitionBuildState(
  from: BuildLifecycleStatus,
  to: BuildLifecycleStatus,
): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidBuildTransition(
  from: BuildLifecycleStatus,
  to: BuildLifecycleStatus,
): void {
  if (!canTransitionBuildState(from, to)) {
    throw new Error(`Illegal build state transition: "${from}" -> "${to}".`);
  }
}

export interface SuccessVerificationInput {
  compilationCompleted: boolean;
  signingCompleted: boolean;
  requiresSigning: boolean;
  artifacts: BuildArtifactRecord[];
  leaseValid: boolean;
  cancellationRequested: boolean;
}

export function verifySuccessPreconditions(
  input: SuccessVerificationInput,
): { ok: true } | { ok: false; reason: string } {
  if (input.cancellationRequested) {
    return { ok: false, reason: "Build was cancelled prior to completion." };
  }
  if (!input.leaseValid) {
    return { ok: false, reason: "Worker lease expired or was superseded by a newer attempt." };
  }
  if (!input.compilationCompleted) {
    return { ok: false, reason: "Native compilation stage did not complete." };
  }
  if (input.requiresSigning && !input.signingCompleted) {
    return { ok: false, reason: "Release build requires verified signing before completion." };
  }
  if (input.artifacts.length === 0) {
    return { ok: false, reason: "No verified output artifact was produced." };
  }
  for (const art of input.artifacts) {
    if (art.sizeBytes <= 0 || art.verificationStatus !== "verified" || !art.sha256) {
      return { ok: false, reason: `Artifact "${art.filename}" failed integrity or size verification.` };
    }
    if (input.requiresSigning && art.signingStatus === "unsigned") {
      return { ok: false, reason: `Release artifact "${art.filename}" cannot be unsigned.` };
    }
  }
  return { ok: true };
}
