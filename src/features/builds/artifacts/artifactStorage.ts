import { sha256Hex } from "@/features/builds/services/hash";
import type { ArtifactShareLinkRecord, BuildArtifactRecord } from "@/features/builds/types";
import { uid } from "@/utils/misc";

export interface CreatedShareLink {
  record: ArtifactShareLinkRecord;
  /** High-entropy single-display token returned once when creating a share link; only sha256 digest is stored. */
  rawToken: string;
}

export function buildStorageObjectPath(
  workspaceId: string,
  projectId: string,
  buildId: string,
  attemptId: string,
  filename: string,
): string {
  const cleanFile = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${workspaceId}/${projectId}/${buildId}/${attemptId}/${cleanFile}`;
}

export function createArtifactShareLink(params: {
  artifact: BuildArtifactRecord;
  createdBy: string;
  ttlMinutes?: number;
  downloadLimit?: number;
}): CreatedShareLink {
  if (params.artifact.isSimulated || params.artifact.verificationStatus !== "verified") {
    throw new Error("Cannot issue downloadable share links for simulated or unverified artifacts.");
  }

  const rawToken = `${uid("shr")}_${sha256Hex(`${params.artifact.id}:${Date.now()}:${Math.random()}`).slice(0, 24)}`;
  const tokenDigest = sha256Hex(rawToken);
  const now = Date.now();
  const ttlMs = Math.max(5, Math.min(24 * 60, params.ttlMinutes ?? 60)) * 60 * 1000;

  return {
    rawToken,
    record: {
      id: uid("link"),
      artifactId: params.artifact.id,
      createdBy: params.createdBy,
      tokenDigest,
      expiresAt: new Date(now + ttlMs).toISOString(),
      revokedAt: null,
      downloadLimit: Math.max(1, params.downloadLimit ?? 20),
      downloadCount: 0,
      createdAt: new Date(now).toISOString(),
    },
  };
}

export function validateAndConsumeShareLink(
  link: ArtifactShareLinkRecord,
  rawToken: string,
): { ok: true; updated: ArtifactShareLinkRecord } | { ok: false; reason: string } {
  if (link.revokedAt) {
    return { ok: false, reason: "Share link has been revoked." };
  }
  if (new Date(link.expiresAt).getTime() <= Date.now()) {
    return { ok: false, reason: "Share link has expired." };
  }
  if (link.downloadCount >= link.downloadLimit) {
    return { ok: false, reason: "Share link download limit reached." };
  }
  if (sha256Hex(rawToken) !== link.tokenDigest) {
    return { ok: false, reason: "Invalid artifact download token." };
  }
  return {
    ok: true,
    updated: { ...link, downloadCount: link.downloadCount + 1 },
  };
}

export function authorizeWorkspaceArtifactAccess(
  artifact: BuildArtifactRecord,
  requesterWorkspaceId: string,
  requesterRole: "owner" | "admin" | "editor" | "viewer",
): { allowed: boolean; reason?: string } {
  if (artifact.workspaceId !== requesterWorkspaceId) {
    return { allowed: false, reason: "Cross-workspace artifact access denied." };
  }
  if (new Date(artifact.expiresAt).getTime() <= Date.now()) {
    return { allowed: false, reason: "Artifact has expired under workspace retention policy." };
  }
  if (requesterRole === "viewer" && artifact.signingStatus === "release_signed") {
    return { allowed: false, reason: "Viewers cannot download private release artifacts by default." };
  }
  return { allowed: true };
}
