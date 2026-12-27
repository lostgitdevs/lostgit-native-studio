import type { AppSchema, EditScope, Platform } from "@/types";

export type ProjectRole = "owner" | "admin" | "editor" | "commenter" | "viewer" | "guest";

export type CollaboratorActivityState =
  | "online"
  | "active"
  | "idle"
  | "away"
  | "disconnected"
  | "reconnecting"
  | "viewing"
  | "editing"
  | "presenting";

export type TransactionOriginTag =
  | `local:${string}`
  | `ai:${string}`
  | "remote:sync"
  | "system:init"
  | "system:epoch_restore"
  | "system:repair";

export interface CollaboratorCursor {
  /** World-space artboard coordinates normalized against zoom/pan/sidebar offsets. */
  worldX: number;
  worldY: number;
  screenId: string;
  platform: Platform;
  updatedAt: number;
}

export interface CollaboratorPresence {
  userId: string;
  sessionId: string;
  displayName: string;
  avatarInitials: string;
  color: string;
  role: ProjectRole;
  activity: CollaboratorActivityState;
  activeScreenId: string;
  activePlatform: Platform;
  selectedComponentIds: string[];
  cursor: CollaboratorCursor | null;
  draggingComponentId?: string | null;
  followingUserId?: string | null;
  isPresenting?: boolean;
  lastHeartbeatAt: number;
}

export interface ComponentLockRecord {
  id: string;
  projectId: string;
  documentEpoch: number;
  targetType: "component" | "screen" | "workflow";
  targetId: string;
  ownerUserId: string;
  ownerName: string;
  sessionId: string;
  lockType: "soft" | "hard";
  createdAt: string;
  expiresAt: string;
}

export interface CommentMessageRecord {
  id: string;
  threadId: string;
  authorId: string;
  authorName: string;
  content: string;
  mentions: string[];
  reactions: Record<string, string[]>;
  editedAt?: string;
  createdAt: string;
}

export interface CommentThreadRecord {
  id: string;
  projectId: string;
  branchId: string;
  targetType: "project" | "screen" | "component" | "canvas" | "workflow" | "ai_proposal" | "build";
  targetId: string;
  targetMissing?: boolean;
  anchorX?: number;
  anchorY?: number;
  status: "open" | "resolved";
  assignedToUserId?: string;
  resolvedByUserId?: string;
  resolvedAt?: string;
  messages: CommentMessageRecord[];
  createdAt: string;
}

export interface ChatMessageRecord {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  message: string;
  mentions: string[];
  targetRefs: { type: "screen" | "component" | "build" | "version"; id: string; label: string }[];
  createdAt: string;
}

export interface ProjectReviewDecision {
  reviewerId: string;
  reviewerName: string;
  revision: number;
  decision: "approved" | "changes_requested" | "rejected";
  notes: string;
  createdAt: string;
}

export interface ProjectReviewRecord {
  id: string;
  projectId: string;
  branchId: string;
  revision: number;
  reviewType: "design" | "functionality" | "android" | "ios" | "backend" | "ai_proposal" | "release";
  title: string;
  description: string;
  requestedBy: string;
  assignedReviewerIds: string[];
  status: "draft" | "pending" | "in_review" | "changes_requested" | "approved" | "cancelled" | "superseded";
  decisions: ProjectReviewDecision[];
  createdAt: string;
}

export interface DesignBranchRecord {
  id: string;
  projectId: string;
  name: string;
  description: string;
  parentBranchId: string | null;
  baseRevision: number;
  baseSnapshot: AppSchema;
  headSnapshot: AppSchema;
  status: "active" | "merged" | "archived";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MergeConflictItem {
  id: string;
  category: "component_prop" | "component_delete" | "screen" | "override" | "theme" | "binding" | "workflow";
  targetId: string;
  targetName: string;
  baseValue: unknown;
  mainValue: unknown;
  branchValue: unknown;
  resolution?: "keep_main" | "take_branch";
}

export interface ThreeWayMergeResult {
  canAutoMerge: boolean;
  mergedApp: AppSchema;
  appliedFromBranch: string[];
  conflicts: MergeConflictItem[];
}

export interface ProjectShareLinkRecord {
  id: string;
  projectId: string;
  accessRole: Exclude<ProjectRole, "owner" | "admin">;
  tokenDigest: string;
  createdBy: string;
  expiresAt: string;
  revokedAt: string | null;
  canDownloadSource: boolean;
  canComment: boolean;
  createdAt: string;
}

export interface CollaborativePatchAction {
  type: "set_prop" | "set_text" | "insert_component" | "delete_component" | "move_component" | "rename_screen";
  componentId?: string;
  screenId?: string;
  scope?: EditScope;
  propKey?: string;
  value?: unknown;
}
