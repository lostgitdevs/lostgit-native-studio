import { z } from "zod";
import { sha256Hex } from "@/features/builds/services/hash";
import { compileNativeProject } from "@/features/codegen";
import { sanitizeBundleId, sanitizePackageName } from "@/features/codegen/shared/safety";
import { containsConfidentialSecret, runIntegrationDiagnostics } from "@/features/integrations/security/redaction";
import type {
  BuildPlatform,
  BuildReadinessFinding,
  BuildReadinessReport,
  BuildRequest,
  ImmutableBuildSnapshot,
  SigningProfileRecord,
} from "@/features/builds/types";
import { validateAppSchema } from "@/schemas/appSchema";
import type { AppSchema } from "@/types";

export const BuildRequestZod = z
  .object({
    projectId: z.string().min(1),
    workspaceId: z.string().min(1),
    requestedBy: z.string().min(1),
    platform: z.enum(["android", "ios"]),
    artifactType: z.enum(["apk", "aab", "ios-simulator", "xcarchive", "ipa", "source-zip"]),
    mode: z.enum(["debug", "release"]),
    environmentId: z.enum(["development", "staging", "production"]),
    sourceRevision: z.number().int().min(1),
    compilerVersion: z.string().min(1),
    applicationName: z.string().min(1).max(80),
    applicationIdentifier: z.string().min(3).max(160),
    versionName: z.string().regex(/^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/, "Version must be semantic (e.g. 1.0.0)"),
    buildNumber: z.number().int().min(1).max(9999999),
    signingProfileId: z.string().optional(),
    operationId: z.string().min(6).max(128),
    simulatedQueueTest: z.boolean().optional(),
  })
  .superRefine((val, ctx) => {
    const androidFormats = new Set(["apk", "aab", "source-zip"]);
    const iosFormats = new Set(["ios-simulator", "xcarchive", "ipa", "source-zip"]);
    if (val.platform === "android" && !androidFormats.has(val.artifactType)) {
      ctx.addIssue({ code: "custom", path: ["artifactType"], message: `Artifact "${val.artifactType}" is invalid for Android.` });
    }
    if (val.platform === "ios" && !iosFormats.has(val.artifactType)) {
      ctx.addIssue({ code: "custom", path: ["artifactType"], message: `Artifact "${val.artifactType}" is invalid for iOS.` });
    }
    if ((val.artifactType === "aab" || val.artifactType === "ipa") && val.mode !== "release") {
      ctx.addIssue({ code: "custom", path: ["mode"], message: `${val.artifactType.toUpperCase()} builds require release mode.` });
    }
  });

export function validateBuildRequest(raw: unknown): { ok: true; request: BuildRequest } | { ok: false; error: string } {
  const parsed = BuildRequestZod.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: first ? `${first.path.join(".") || "request"}: ${first.message}` : "Invalid build request",
    };
  }
  return { ok: true, request: parsed.data as BuildRequest };
}

function scrubSecretsFromAppForSnapshot(app: AppSchema): { sanitized: AppSchema; scrubbedCount: number } {
  const clone = structuredClone(app);
  let scrubbedCount = 0;

  if (clone.integrations) {
    for (const ds of clone.integrations.dataSources) {
      for (const envName of ["development", "staging", "production"] as const) {
        const env = ds.environments[envName];
        if (!env) continue;
        if (env.publishableKey && containsConfidentialSecret(env.publishableKey)) {
          env.publishableKey = "[SCRUBBED_SECRET]";
          scrubbedCount++;
        }
        if (env.headers) {
          for (const [hk, hv] of Object.entries(env.headers)) {
            if (containsConfidentialSecret(hv) || /authorization|cookie|secret|apikey/i.test(hk)) {
              delete env.headers[hk];
              scrubbedCount++;
            }
          }
        }
      }
    }
  }

  return { sanitized: clone, scrubbedCount };
}

export function createImmutableBuildSnapshot(
  app: AppSchema,
  projectId: string,
  revision: number,
): ImmutableBuildSnapshot {
  const { sanitized, scrubbedCount } = scrubSecretsFromAppForSnapshot(app);
  const canonicalJson = JSON.stringify(sanitized);
  const sha256 = sha256Hex(canonicalJson);

  const assetRefs: string[] = [];
  for (const scr of sanitized.screens) {
    for (const cmp of scr.components) {
      if (cmp.props.assetId) assetRefs.push(cmp.props.assetId);
    }
  }

  return {
    id: `snap_${projectId}_r${revision}_${sha256.slice(0, 10)}`,
    projectId,
    revision,
    sha256,
    sanitizedAppJson: canonicalJson,
    assetReferences: Array.from(new Set(assetRefs)),
    excludedSensitiveKeysCount: scrubbedCount,
    createdAt: new Date().toISOString(),
  };
}

export function validateBuildReadiness(params: {
  app: AppSchema;
  platform: BuildPlatform;
  artifactType: BuildRequest["artifactType"];
  mode: BuildRequest["mode"];
  applicationName: string;
  applicationIdentifier: string;
  versionName: string;
  buildNumber: number;
  signingProfiles?: SigningProfileRecord[];
  signingProfileId?: string;
  compilerVersion?: string;
}): BuildReadinessReport {
  const findings: BuildReadinessFinding[] = [];

  const schemaCheck = validateAppSchema(params.app);
  if (!schemaCheck.ok) {
    findings.push({
      id: "ready_schema",
      severity: "error",
      platform: "both",
      code: "INVALID_APP_SCHEMA",
      title: "Invalid application schema",
      message: schemaCheck.error,
      remediation: "Fix schema validation errors in Visual Builder before compiling.",
      targetType: "settings",
    });
  }

  if (!params.applicationName.trim()) {
    findings.push({
      id: "ready_app_name",
      severity: "error",
      platform: "both",
      code: "MISSING_APP_NAME",
      title: "Missing application name",
      message: "Application display name cannot be blank.",
      remediation: "Enter an application name in Project Settings or Build Configuration.",
      targetType: "settings",
    });
  }

  if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/.test(params.versionName)) {
    findings.push({
      id: "ready_semver",
      severity: "error",
      platform: "both",
      code: "INVALID_VERSION",
      title: "Invalid semantic version",
      message: `Version "${params.versionName}" must follow MAJOR.MINOR.PATCH (e.g. 1.0.0).`,
      remediation: "Set a valid version string such as 1.0.0.",
      targetType: "settings",
    });
  }

  if (!Number.isInteger(params.buildNumber) || params.buildNumber < 1) {
    findings.push({
      id: "ready_build_num",
      severity: "error",
      platform: "both",
      code: "INVALID_BUILD_NUMBER",
      title: "Invalid build number",
      message: "Build number must be a positive integer >= 1.",
      remediation: "Set buildNumber to 1 or increment from the previous release.",
      targetType: "settings",
    });
  }

  if (params.platform === "android") {
    const pkgCheck = sanitizePackageName(params.applicationIdentifier);
    if (!pkgCheck.valid) {
      findings.push({
        id: "ready_android_pkg",
        severity: "error",
        platform: "android",
        code: "INVALID_ANDROID_PACKAGE",
        title: "Invalid Android application ID",
        message: `"${params.applicationIdentifier}" is not a valid dot-separated Android package name.`,
        remediation: `Use a valid reverse-domain identifier like "${pkgCheck.value}".`,
        targetType: "settings",
      });
    }
  } else {
    const bundleCheck = sanitizeBundleId(params.applicationIdentifier);
    if (!bundleCheck.valid) {
      findings.push({
        id: "ready_ios_bundle",
        severity: "error",
        platform: "ios",
        code: "INVALID_IOS_BUNDLE_ID",
        title: "Invalid iOS Bundle Identifier",
        message: `"${params.applicationIdentifier}" is not a valid Apple bundle identifier.`,
        remediation: `Use a valid RFC-compliant bundle ID like "${bundleCheck.value}".`,
        targetType: "settings",
      });
    }
  }

  // Run Phase 07 compiler structural checks in strict inspection mode
  if (schemaCheck.ok) {
    const compiled = compileNativeProject(params.app, {
      target: params.platform,
      applicationName: params.applicationName || params.app.name,
      packageName: params.platform === "android" ? params.applicationIdentifier : "com.lostgit.app",
      bundleId: params.platform === "ios" ? params.applicationIdentifier : "com.lostgit.app",
      versionName: params.versionName,
      buildNumber: params.buildNumber,
    });
    for (const d of compiled.diagnostics) {
      if (d.severity === "error") {
        findings.push({
          id: `comp_${d.code}_${d.componentId ?? "root"}`,
          severity: "error",
          platform: params.platform,
          code: d.code,
          title: `Compiler readiness issue (${d.code})`,
          message: d.message,
          remediation: d.suggestion ?? "Inspect the affected component or screen.",
          targetType: d.componentId ? "component" : d.screenId ? "screen" : "settings",
          screenId: d.screenId,
          componentId: d.componentId,
        });
      }
    }
  }

  // Backend integration readiness & secret leak gate
  if (params.app.integrations) {
    for (const d of runIntegrationDiagnostics(params.app.integrations)) {
      findings.push({
        id: d.id,
        severity: d.code === "SECURITY_WARNING" ? "error" : d.severity,
        platform: "both",
        code: d.code,
        title: `Integration: ${d.targetName}`,
        message: d.message,
        remediation: d.remediation,
        targetType: "integration",
      });
    }
  }

  // Release signing enforcement
  const needsSigning =
    params.artifactType === "aab" ||
    params.artifactType === "ipa" ||
    (params.mode === "release" && params.artifactType !== "source-zip");

  if (needsSigning) {
    const matchedProfile = params.signingProfiles?.find(
      (sp) => sp.id === params.signingProfileId && sp.platform === params.platform && sp.status === "active",
    );
    if (!matchedProfile) {
      findings.push({
        id: "ready_signing_missing",
        severity: "error",
        platform: params.platform,
        code: "MISSING_SIGNING_PROFILE",
        title: `Release signing required for ${params.artifactType.toUpperCase()}`,
        message: `Cannot publish a release ${params.platform.toUpperCase()} ${params.artifactType} without an active signing profile.`,
        remediation: `Configure or select an active ${params.platform === "android" ? "Android keystore / upload key" : "Apple Distribution certificate & provisioning profile"} in Signing Settings.`,
        targetType: "signing",
      });
    }
  }

  const blockingErrorCount = findings.filter((f) => f.severity === "error").length;
  const warningCount = findings.filter((f) => f.severity === "warning").length;
  return {
    ready: blockingErrorCount === 0,
    blockingErrorCount,
    warningCount,
    findings,
  };
}
