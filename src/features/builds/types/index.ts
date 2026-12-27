export type BuildPlatform = "android" | "ios";

export type BuildArtifactType = "apk" | "aab" | "ios-simulator" | "xcarchive" | "ipa" | "source-zip";

export type BuildMode = "debug" | "release";

export type BuildEnvironmentName = "development" | "staging" | "production";

export type BuildLifecycleStatus =
  | "draft"
  | "validating"
  | "queued"
  | "assigned"
  | "preparing"
  | "compiling"
  | "testing"
  | "signing"
  | "packaging"
  | "verifying"
  | "uploading"
  | "succeeded"
  | "failed"
  | "cancellation_requested"
  | "cancelled"
  | "timed_out"
  | "infrastructure_failed";

export type BuildLogStage =
  | "validation"
  | "queue"
  | "assignment"
  | "preparation"
  | "dependencies"
  | "compilation"
  | "testing"
  | "signing"
  | "packaging"
  | "verification"
  | "upload"
  | "completion";

export type BuildFailureCategory =
  | "configuration_error"
  | "compiler_error"
  | "signing_error"
  | "toolchain_unavailable"
  | "timeout"
  | "infrastructure_error"
  | "cancelled"
  | "upload_error";

export interface BuildRequest {
  projectId: string;
  workspaceId: string;
  requestedBy: string;
  platform: BuildPlatform;
  artifactType: BuildArtifactType;
  mode: BuildMode;
  environmentId: BuildEnvironmentName;
  sourceRevision: number;
  compilerVersion: string;
  applicationName: string;
  applicationIdentifier: string;
  versionName: string;
  buildNumber: number;
  signingProfileId?: string;
  operationId: string;
  simulatedQueueTest?: boolean;
}

export interface BuildManifest {
  buildId: string;
  projectId: string;
  workspaceId: string;
  sourceRevision: number;
  sourceSha256: string;
  targetPlatform: BuildPlatform;
  artifactType: BuildArtifactType;
  mode: BuildMode;
  applicationIdentifier: string;
  applicationName: string;
  versionName: string;
  buildNumber: number;
  compilerVersion: string;
  toolchainVersion: string;
  sourceArtifactReference: string;
  assetManifestReference: string;
  environmentReference: BuildEnvironmentName;
  signingProfileId?: string;
  createdAt: string;
}

export interface ImmutableBuildSnapshot {
  id: string;
  projectId: string;
  revision: number;
  sha256: string;
  sanitizedAppJson: string;
  assetReferences: string[];
  excludedSensitiveKeysCount: number;
  createdAt: string;
}

export interface BuildReadinessFinding {
  id: string;
  severity: "error" | "warning" | "info";
  platform: BuildPlatform | "both";
  code: string;
  title: string;
  message: string;
  remediation: string;
  targetType: "component" | "screen" | "settings" | "integration" | "signing" | "toolchain";
  screenId?: string;
  componentId?: string;
}

export interface BuildReadinessReport {
  ready: boolean;
  blockingErrorCount: number;
  warningCount: number;
  findings: BuildReadinessFinding[];
}

export interface BuildEventLog {
  id: string;
  buildJobId: string;
  attemptId: string;
  sequenceNumber: number;
  timestamp: string;
  stage: BuildLogStage;
  severity: "info" | "warning" | "error" | "success";
  message: string;
}

export interface BuildArtifactRecord {
  id: string;
  buildJobId: string;
  attemptId: string;
  projectId: string;
  workspaceId: string;
  artifactType: BuildArtifactType;
  storageProvider: "local-dev" | "supabase-storage" | "cloudflare-r2";
  storagePath: string;
  filename: string;
  sizeBytes: number;
  sha256: string;
  signingStatus: "unsigned" | "debug_signed" | "release_signed" | "verified_source_archive";
  verificationStatus: "verified" | "failed" | "pending";
  isSimulated: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface BuildDiagnosticRecord {
  id: string;
  buildJobId: string;
  attemptId: string;
  platform: BuildPlatform;
  severity: "error" | "warning";
  category:
    | "gradle"
    | "kotlin"
    | "manifest"
    | "swift"
    | "xcode"
    | "signing"
    | "provisioning"
    | "dependency"
    | "infrastructure";
  diagnosticCode: string;
  filePath?: string;
  lineNumber?: number;
  columnNumber?: number;
  componentId?: string;
  screenId?: string;
  message: string;
  suggestedFix: string;
  retryEligible: boolean;
}

export interface BuildAttemptRecord {
  id: string;
  buildJobId: string;
  attemptNumber: number;
  workerId: string | null;
  leaseToken: string | null;
  leaseExpiresAt: string | null;
  heartbeatAt: string | null;
  status: BuildLifecycleStatus;
  startedAt: string;
  completedAt: string | null;
  failureCategory?: BuildFailureCategory;
  errorCode?: string;
}

export interface BuildJobRecord {
  id: string;
  operationId: string;
  workspaceId: string;
  projectId: string;
  requestedBy: string;
  platform: BuildPlatform;
  artifactType: BuildArtifactType;
  mode: BuildMode;
  environmentId: BuildEnvironmentName;
  applicationName: string;
  applicationIdentifier: string;
  versionName: string;
  buildNumber: number;
  sourceRevision: number;
  sourceSnapshotId: string;
  manifest: BuildManifest;
  status: BuildLifecycleStatus;
  priority: number;
  attemptCount: number;
  maxAttempts: number;
  failureCategory?: BuildFailureCategory;
  errorMessage?: string;
  isSimulated: boolean;
  durationMs: number;
  queuedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  logs: BuildEventLog[];
  diagnostics: BuildDiagnosticRecord[];
  artifacts: BuildArtifactRecord[];
}

export interface SigningProfileRecord {
  id: string;
  workspaceId: string;
  projectId: string;
  name: string;
  platform: BuildPlatform;
  signingType: "debug_managed" | "release_keystore" | "play_upload" | "apple_development" | "apple_distribution";
  /** Opaque KMS/vault reference — NEVER stores keystrokes, certificates, or plaintext passwords. */
  credentialReference: string;
  keyAlias?: string;
  appleTeamId?: string;
  certificateFingerprint?: string;
  provisioningProfileName?: string;
  expiresAt?: string;
  status: "active" | "expired" | "incomplete";
  createdAt: string;
}

export interface BuildWorkerRecord {
  id: string;
  workerType: "android-linux" | "android-docker" | "ios-macos" | "queue-simulator";
  platform: BuildPlatform;
  supportedToolchains: string[];
  capabilities: string[];
  status: "online" | "busy" | "offline";
  maximumConcurrency: number;
  activeJobs: number;
  lastHeartbeatAt: string;
}

export interface ArtifactShareLinkRecord {
  id: string;
  artifactId: string;
  createdBy: string;
  tokenDigest: string;
  expiresAt: string;
  revokedAt: string | null;
  downloadLimit: number;
  downloadCount: number;
  createdAt: string;
}

export interface BuildUsageRecord {
  id: string;
  workspaceId: string;
  projectId: string;
  buildJobId: string;
  attemptId: string;
  workerType: string;
  platform: BuildPlatform;
  executionDurationSeconds: number;
  artifactBytes: number;
  status: "succeeded" | "failed" | "cancelled" | "infrastructure_failed";
  billableEligible: boolean;
  createdAt: string;
}

export interface BuildEntitlements {
  planTier: "free" | "pro" | "team" | "enterprise";
  monthlyBuildMinutesLimit: number;
  monthlyBuildMinutesUsed: number;
  maxConcurrentBuilds: number;
  maxQueuedBuilds: number;
  androidEnabled: boolean;
  iosEnabled: boolean;
  releaseSigningEnabled: boolean;
  artifactRetentionDays: number;
}

export interface ToolchainAvailabilityReport {
  hostOs: string;
  checkedAt: string;
  android: {
    javaAvailable: boolean;
    javaVersion?: string;
    gradleAvailable: boolean;
    androidHomeSet: boolean;
    androidSdkExists: boolean;
    sdkManagerAvailable: boolean;
    adbAvailable: boolean;
    dockerAvailable: boolean;
    canCompileRealApk: boolean;
    missingRequirements: string[];
  };
  ios: {
    isMacOs: boolean;
    xcodebuildAvailable: boolean;
    swiftAvailable: boolean;
    canCompileRealIpa: boolean;
    missingRequirements: string[];
  };
}
