import type { BuildMode, BuildPlatform, SigningProfileRecord } from "@/features/builds/types";
import { containsConfidentialSecret } from "@/features/integrations/security/redaction";

export interface SigningValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateSigningProfileMetadata(input: {
  name: string;
  platform: BuildPlatform;
  credentialReference: string;
  appleTeamId?: string;
  keyAlias?: string;
}): SigningValidationResult {
  if (!input.name.trim()) {
    return { valid: false, reason: "Signing profile name is required." };
  }
  if (!input.credentialReference.trim()) {
    return { valid: false, reason: "Opaque vault/KMS credential reference is required." };
  }
  // Strictly block raw private keys, PEM blocks, or secret material in profile metadata
  if (
    containsConfidentialSecret(input.credentialReference) ||
    input.credentialReference.includes("-----BEGIN") ||
    input.credentialReference.length > 140
  ) {
    return {
      valid: false,
      reason: "Signing profiles must store only an opaque vault reference, never private key contents or passwords.",
    };
  }
  if (input.platform === "ios" && input.appleTeamId && !/^[A-Z0-9]{10}$/.test(input.appleTeamId)) {
    return {
      valid: false,
      reason: "Apple Team ID must be a 10-character uppercase alphanumeric identifier.",
    };
  }
  return { valid: true };
}

export function resolveSigningRequirement(
  platform: BuildPlatform,
  mode: BuildMode,
  artifactType: string,
  profile?: SigningProfileRecord,
): { required: boolean; satisfied: boolean; signingStatus: "unsigned" | "debug_signed" | "release_signed"; message: string } {
  if (artifactType === "source-zip") {
    return { required: false, satisfied: true, signingStatus: "unsigned", message: "Source archive export does not require binary signing." };
  }

  if (mode === "debug" && platform === "android" && artifactType === "apk") {
    return {
      required: false,
      satisfied: true,
      signingStatus: "debug_signed",
      message: "Uses isolated worker debug keystore (development testing only — not for Play Store distribution).",
    };
  }

  if (platform === "ios" && artifactType === "ios-simulator") {
    return {
      required: false,
      satisfied: true,
      signingStatus: "unsigned",
      message: "Simulator builds run without an Apple distribution certificate.",
    };
  }

  if (!profile || profile.platform !== platform || profile.status !== "active") {
    return {
      required: true,
      satisfied: false,
      signingStatus: "unsigned",
      message: `Active ${platform === "android" ? "Android upload/release keystore" : "Apple distribution certificate & provisioning"} profile required.`,
    };
  }

  if (profile.expiresAt && new Date(profile.expiresAt).getTime() <= Date.now()) {
    return {
      required: true,
      satisfied: false,
      signingStatus: "unsigned",
      message: `Signing profile "${profile.name}" expired on ${profile.expiresAt}.`,
    };
  }

  return {
    required: true,
    satisfied: true,
    signingStatus: "release_signed",
    message: `Release signing verified via reference "${profile.credentialReference}".`,
  };
}
