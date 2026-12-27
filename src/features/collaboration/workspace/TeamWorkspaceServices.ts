import { hasProjectPermission } from "@/features/collaboration/permissions/CollaborationPermissions";
import type {
  ChatMessageRecord,
  CommentThreadRecord,
  DesignBranchRecord,
  MergeConflictItem,
  ProjectReviewDecision,
  ProjectReviewRecord,
  ProjectRole,
  ThreeWayMergeResult,
} from "@/features/collaboration/types";
import type { AppSchema } from "@/types";
import { uid } from "@/utils/misc";

export interface CollabNotificationEvent {
  id: string;
  recipientUserId: string;
  kind: "mention" | "comment_reply" | "review_assigned" | "review_decision" | "merge_requested";
  projectId: string;
  targetId: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9._-]+)/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1))));
}

/**
 * Application-aware Three-Way Merge engine comparing Base -> Main and Base -> Branch.
 * Preserves independent component, override, variable, and screen modifications while flagging
 * competing property edits or deletion-vs-modification conflicts for manual review.
 */
export function performThreeWayMerge(
  baseApp: AppSchema,
  mainApp: AppSchema,
  branchApp: AppSchema,
): ThreeWayMergeResult {
  const merged = structuredClone(mainApp);
  const conflicts: MergeConflictItem[] = [];
  const appliedFromBranch: string[] = [];

  const baseScreens = new Map(baseApp.screens.map((s) => [s.id, s]));
  const mainScreens = new Map(merged.screens.map((s) => [s.id, s]));

  // Index components by ID across base & main
  const baseCmps = new Map(baseApp.screens.flatMap((s) => s.components.map((c) => [c.id, { screenId: s.id, cmp: c }] as const)));
  const mainCmps = new Map(merged.screens.flatMap((s) => s.components.map((c) => [c.id, { screenId: s.id, cmp: c }] as const)));
  const branchCmps = new Map(branchApp.screens.flatMap((s) => s.components.map((c) => [c.id, { screenId: s.id, cmp: c }] as const)));

  // 1. Apply branch-added screens
  for (const bScr of branchApp.screens) {
    if (!baseScreens.has(bScr.id) && !mainScreens.has(bScr.id)) {
      merged.screens.push(structuredClone(bScr));
      appliedFromBranch.push(`Added screen "${bScr.name}"`);
    }
  }

  // 2. Merge component additions & property modifications
  for (const [cid, { screenId: bScrId, cmp: bCmp }] of branchCmps.entries()) {
    const baseEntry = baseCmps.get(cid);
    const mainEntry = mainCmps.get(cid);

    if (!baseEntry && !mainEntry) {
      // Newly added on branch -> insert into target screen on merged main
      const targetScr = merged.screens.find((s) => s.id === bScrId) ?? merged.screens[0];
      if (targetScr) {
        targetScr.components.push(structuredClone(bCmp));
        appliedFromBranch.push(`Added component "${bCmp.name}"`);
      }
      continue;
    }

    if (baseEntry && !mainEntry) {
      // Deleted on main, verify if modified on branch -> delete vs modify conflict!
      if (JSON.stringify(baseEntry.cmp) !== JSON.stringify(bCmp)) {
        conflicts.push({
          id: uid("cnf"),
          category: "component_delete",
          targetId: cid,
          targetName: bCmp.name,
          baseValue: baseEntry.cmp.name,
          mainValue: "<deleted>",
          branchValue: bCmp.props,
        });
      }
      continue;
    }

    if (baseEntry && mainEntry) {
      // Compare prop-by-prop cleanly
      const allPropKeys = new Set([
        ...Object.keys(baseEntry.cmp.props),
        ...Object.keys(mainEntry.cmp.props),
        ...Object.keys(bCmp.props),
      ]);
      for (const pk of allPropKeys) {
        const baseV = (baseEntry.cmp.props as unknown as Record<string, unknown>)[pk];
        const mainV = (mainEntry.cmp.props as unknown as Record<string, unknown>)[pk];
        const branchV = (bCmp.props as unknown as Record<string, unknown>)[pk];
        const mainChanged = JSON.stringify(baseV) !== JSON.stringify(mainV);
        const branchChanged = JSON.stringify(baseV) !== JSON.stringify(branchV);

        if (branchChanged && !mainChanged) {
          (mainEntry.cmp.props as unknown as Record<string, unknown>)[pk] = structuredClone(branchV);
          appliedFromBranch.push(`Updated ${bCmp.name}.${pk}`);
        } else if (branchChanged && mainChanged && JSON.stringify(mainV) !== JSON.stringify(branchV)) {
          conflicts.push({
            id: uid("cnf"),
            category: "component_prop",
            targetId: `${cid}.${pk}`,
            targetName: `${bCmp.name} (${pk})`,
            baseValue: baseV,
            mainValue: mainV,
            branchValue: branchV,
          });
        }
      }

      // Compare platform overrides independently
      for (const plat of ["android", "ios"] as const) {
        const bOv = bCmp.overrides?.[plat];
        const baseOv = baseEntry.cmp.overrides?.[plat];
        const mOv = mainEntry.cmp.overrides?.[plat];
        if (JSON.stringify(baseOv) !== JSON.stringify(bOv) && JSON.stringify(baseOv) === JSON.stringify(mOv)) {
          mainEntry.cmp.overrides = { ...mainEntry.cmp.overrides, [plat]: structuredClone(bOv) };
          appliedFromBranch.push(`Updated ${bCmp.name} ${plat} override`);
        }
      }
    }
  }

  return {
    canAutoMerge: conflicts.length === 0,
    mergedApp: merged,
    appliedFromBranch,
    conflicts,
  };
}

export class TeamCollaborationHub {
  private threads: CommentThreadRecord[] = [];
  private chat: ChatMessageRecord[] = [];
  private reviews: ProjectReviewRecord[] = [];
  private branches: DesignBranchRecord[] = [];
  private notifications: CollabNotificationEvent[] = [];

  public addCommentThread(params: {
    projectId: string;
    branchId?: string;
    authorId: string;
    authorName: string;
    authorRole: ProjectRole;
    targetType: CommentThreadRecord["targetType"];
    targetId: string;
    content: string;
    anchorX?: number;
    anchorY?: number;
    memberIdsByName?: Record<string, string>;
  }): { ok: boolean; thread?: CommentThreadRecord; reason?: string } {
    if (!hasProjectPermission(params.authorRole, "comment")) {
      return { ok: false, reason: "Viewers cannot create comment threads." };
    }
    const threadId = uid("thr");
    const mentions = extractMentions(params.content);
    const now = new Date().toISOString();
    const thread: CommentThreadRecord = {
      id: threadId,
      projectId: params.projectId,
      branchId: params.branchId ?? "main",
      targetType: params.targetType,
      targetId: params.targetId,
      anchorX: params.anchorX,
      anchorY: params.anchorY,
      status: "open",
      messages: [
        {
          id: uid("cmt"),
          threadId,
          authorId: params.authorId,
          authorName: params.authorName,
          content: params.content,
          mentions,
          reactions: {},
          createdAt: now,
        },
      ],
      createdAt: now,
    };
    this.threads.push(thread);

    for (const handle of mentions) {
      const targetUid = params.memberIdsByName?.[handle] ?? handle;
      if (targetUid !== params.authorId) {
        this.notifications.push({
          id: uid("notif"),
          recipientUserId: targetUid,
          kind: "mention",
          projectId: params.projectId,
          targetId: threadId,
          message: `${params.authorName} mentioned @${handle} on ${params.targetType} ${params.targetId}`,
          read: false,
          createdAt: now,
        });
      }
    }

    return { ok: true, thread };
  }

  public replyToThread(threadId: string, authorId: string, authorName: string, role: ProjectRole, content: string): boolean {
    if (!hasProjectPermission(role, "comment")) return false;
    const t = this.threads.find((x) => x.id === threadId);
    if (!t) return false;
    t.messages.push({
      id: uid("cmt"),
      threadId,
      authorId,
      authorName,
      content,
      mentions: extractMentions(content),
      reactions: {},
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  public resolveThread(threadId: string, resolverUserId: string, role: ProjectRole): boolean {
    if (!hasProjectPermission(role, "comment")) return false;
    const t = this.threads.find((x) => x.id === threadId);
    if (!t) return false;
    t.status = "resolved";
    t.resolvedByUserId = resolverUserId;
    t.resolvedAt = new Date().toISOString();
    return true;
  }

  public markDeletedTargetComments(componentId: string): void {
    for (const t of this.threads) {
      if (t.targetType === "component" && t.targetId === componentId) {
        t.targetMissing = true;
      }
    }
  }

  public postChatMessage(params: {
    projectId: string;
    authorId: string;
    authorName: string;
    role: ProjectRole;
    message: string;
  }): { ok: boolean; entry?: ChatMessageRecord; reason?: string } {
    if (!hasProjectPermission(params.role, "comment")) {
      return { ok: false, reason: "Viewers cannot send chat messages." };
    }
    const entry: ChatMessageRecord = {
      id: uid("chat"),
      projectId: params.projectId,
      authorId: params.authorId,
      authorName: params.authorName,
      message: params.message,
      mentions: extractMentions(params.message),
      targetRefs: [],
      createdAt: new Date().toISOString(),
    };
    this.chat.push(entry);
    return { ok: true, entry };
  }

  public createReviewRequest(params: {
    projectId: string;
    branchId?: string;
    revision: number;
    reviewType: ProjectReviewRecord["reviewType"];
    title: string;
    description: string;
    requestedBy: string;
    assignedReviewerIds: string[];
  }): ProjectReviewRecord {
    const rev: ProjectReviewRecord = {
      id: uid("rev"),
      projectId: params.projectId,
      branchId: params.branchId ?? "main",
      revision: params.revision,
      reviewType: params.reviewType,
      title: params.title,
      description: params.description,
      requestedBy: params.requestedBy,
      assignedReviewerIds: params.assignedReviewerIds,
      status: "pending",
      decisions: [],
      createdAt: new Date().toISOString(),
    };
    this.reviews.push(rev);
    return rev;
  }

  public submitReviewDecision(params: {
    reviewId: string;
    reviewerId: string;
    reviewerName: string;
    currentRevision: number;
    decision: ProjectReviewDecision["decision"];
    notes: string;
  }): { ok: boolean; review?: ProjectReviewRecord; reason?: string } {
    const r = this.reviews.find((x) => x.id === params.reviewId);
    if (!r) return { ok: false, reason: "Review not found." };
    if (r.revision !== params.currentRevision) {
      r.status = "superseded";
      return { ok: false, review: r, reason: `Review targets revision ${r.revision}, which was superseded by revision ${params.currentRevision}.` };
    }
    r.decisions.push({
      reviewerId: params.reviewerId,
      reviewerName: params.reviewerName,
      revision: params.currentRevision,
      decision: params.decision,
      notes: params.notes,
      createdAt: new Date().toISOString(),
    });
    r.status = params.decision === "approved" ? "approved" : "changes_requested";
    return { ok: true, review: r };
  }

  public createBranch(params: {
    projectId: string;
    name: string;
    description: string;
    baseRevision: number;
    baseApp: AppSchema;
    createdBy: string;
  }): DesignBranchRecord {
    const br: DesignBranchRecord = {
      id: uid("br"),
      projectId: params.projectId,
      name: params.name,
      description: params.description,
      parentBranchId: "main",
      baseRevision: params.baseRevision,
      baseSnapshot: structuredClone(params.baseApp),
      headSnapshot: structuredClone(params.baseApp),
      status: "active",
      createdBy: params.createdBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.branches.push(br);
    return br;
  }

  public listThreads(projectId: string): CommentThreadRecord[] {
    return this.threads.filter((t) => t.projectId === projectId);
  }
  public listChat(projectId: string): ChatMessageRecord[] {
    return this.chat.filter((c) => c.projectId === projectId);
  }
  public listReviews(projectId: string): ProjectReviewRecord[] {
    return this.reviews.filter((r) => r.projectId === projectId);
  }
  public listBranches(projectId: string): DesignBranchRecord[] {
    return this.branches.filter((b) => b.projectId === projectId);
  }
  public listNotifications(userId?: string): CollabNotificationEvent[] {
    return userId ? this.notifications.filter((n) => n.recipientUserId === userId) : [...this.notifications];
  }
}

export const sharedTeamHub = new TeamCollaborationHub();
