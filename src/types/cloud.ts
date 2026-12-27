import type { AppSchema, BuildStatus, Platform } from "@/types";

export type WorkspaceType = "personal" | "team";
export type WorkspaceRole = "owner" | "admin" | "editor" | "viewer";
export type MemberStatus = "active" | "suspended";
export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";
export type ProjectStatus = "active" | "archived" | "trashed";
export type VersionType = "manual" | "automatic" | "pre_restore" | "pre_import" | "milestone";
export type AssetLifecycleStatus = "pending" | "ready" | "failed" | "deleted";

export type AppErrorCode =
  | "AUTH_REQUIRED"
  | "SESSION_EXPIRED"
  | "EMAIL_NOT_VERIFIED"
  | "PROFILE_NOT_FOUND"
  | "WORKSPACE_NOT_FOUND"
  | "WORKSPACE_ACCESS_DENIED"
  | "PROJECT_NOT_FOUND"
  | "PROJECT_ACCESS_DENIED"
  | "DOCUMENT_INVALID"
  | "SCHEMA_UNSUPPORTED"
  | "REVISION_CONFLICT"
  | "CLOUD_SAVE_FAILED"
  | "NETWORK_OFFLINE"
  | "STORAGE_UPLOAD_FAILED"
  | "STORAGE_QUOTA_EXCEEDED"
  | "INVITATION_EXPIRED"
  | "INVITATION_INVALID"
  | "INVITATION_REVOKED"
  | "OPERATION_ALREADY_APPLIED";

export type Permission =
  | "workspace.view"
  | "workspace.edit"
  | "workspace.delete"
  | "workspace.transfer_ownership"
  | "members.invite"
  | "members.manage"
  | "project.view"
  | "project.preview"
  | "project.create"
  | "project.edit"
  | "project.duplicate"
  | "project.export"
  | "project.delete"
  | "version.create"
  | "version.restore"
  | "asset.upload"
  | "asset.delete"
  | "activity.view";

export interface UserProfile {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  displayName: string;
  avatarPath: string | null;
  bio: string;
  designation: string;
  websiteUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  country: string;
  timezone: string;
  preferredLanguage: string;
  onboardingCompleted: boolean;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  id: string;
  userId: string;
  theme: "light" | "dark" | "system";
  language: string;
  editorPreferences: Record<string, unknown>;
  notificationPreferences: Record<string, boolean>;
  motionPreferences: Record<string, boolean>;
  defaultPlatform: "android" | "ios" | "both";
  defaultDevice: string;
  lastWorkspaceId: string | null;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoPath: string | null;
  workspaceType: WorkspaceType;
  createdBy: string;
  status: "active" | "deleted";
  role: WorkspaceRole;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  fullName: string;
  displayName: string;
  avatarPath: string | null;
  role: WorkspaceRole;
  status: MemberStatus;
  joinedAt: string;
}

export interface WorkspaceInvitation {
  id: string;
  workspaceId: string;
  invitedEmail: string;
  role: Exclude<WorkspaceRole, "owner">;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  invitePath?: string;
}

export interface ProjectFolder {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  workspaceId: string;
  folderId: string | null;
  name: string;
  appName: string;
  slug: string;
  description: string;
  packageName: string;
  bundleId: string;
  supportedPlatforms: Platform[];
  status: ProjectStatus;
  buildStatus: BuildStatus;
  favorite: boolean;
  backend: string;
  aiProvider: string;
  revision: number;
  schemaVersion: number;
  updatedAt: string;
  createdAt: string;
  source: "local" | "cloud" | "hybrid";
}

export interface ProjectDocumentRecord {
  projectId: string;
  document: AppSchema;
  schemaVersion: number;
  revision: number;
  updatedBy: string | null;
  updatedAt: string;
}

export interface CloudProjectVersion {
  id: string;
  projectId: string;
  revision: number;
  schemaVersion: number;
  title: string;
  description: string;
  snapshot: AppSchema;
  versionType: VersionType;
  createdBy: string;
  authorName?: string;
  createdAt: string;
}

export interface CloudProjectAsset {
  id: string;
  projectId: string;
  uploadedBy: string;
  originalFilename: string;
  storageBucket: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  assetType: "Image" | "Vector" | "Icon" | "Font" | "File";
  status: AssetLifecycleStatus;
  signedUrl?: string;
  createdAt: string;
}

export interface CloudNotification {
  id: string;
  userId: string;
  workspaceId: string | null;
  type: string;
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: string;
  workspaceId: string;
  projectId: string | null;
  actorUserId: string | null;
  actorName?: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface WorkspaceUsage {
  workspaceId: string;
  projectCount: number;
  archivedCount: number;
  storageBytes: number;
  activeMemberCount: number;
  updatedAt: string;
}

export type SyncState =
  | "local_only"
  | "loading"
  | "saved_locally"
  | "pending_sync"
  | "syncing"
  | "synced"
  | "offline"
  | "conflict"
  | "permission_revoked"
  | "sync_failed";

export interface SyncMetadata {
  localProjectId: string;
  remoteProjectId: string | null;
  accountId: string | null;
  workspaceId: string | null;
  lastConfirmedRevision: number;
  baselineDocument: AppSchema | null;
  localSeq: number;
  pendingOperationId: string | null;
  lastSyncedAt: string | null;
  state: SyncState;
  retryCount: number;
  lastErrorCode: AppErrorCode | null;
  lastErrorMessage: string | null;
}

export interface PendingSyncOperation {
  operationId: string;
  projectId: string;
  accountId: string;
  workspaceId: string;
  expectedRevision: number;
  document: AppSchema;
  schemaVersion: number;
  createdAt: string;
  attempts: number;
  nextAttemptAt: number;
}

export type SaveDocumentResult =
  | {
      ok: true;
      revision: number;
      operationId: string;
      alreadyApplied?: boolean;
      updatedAt: string;
    }
  | {
      ok: false;
      code: AppErrorCode;
      message: string;
      serverRevision?: number;
      retryable: boolean;
    };
