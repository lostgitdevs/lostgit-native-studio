import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { blankApp } from "@/data/apps";
import { sharedCommercialEngine } from "@/features/billing/engine/commercialEngine";
import {
  applyCollaborativeTextEdit,
  applyComponentPropertyPatch,
  applicationToCollaborativeDocument,
  collaborativeDocumentToApplication,
  createSelectiveUndoManager,
  deleteComponentFromYDoc,
  insertComponentIntoYDoc,
} from "@/features/collaboration/core/CollaborativeDocument";
import {
  checkCollaborationSeatEntitlement,
  createProjectShareLink,
  hasProjectPermission,
  verifyProjectShareToken,
} from "@/features/collaboration/permissions/CollaborationPermissions";
import {
  assignCollaboratorColor,
  clientToWorldCoordinates,
  PresenceCoordinator,
} from "@/features/collaboration/presence/PresenceManager";
import { CollaborationRoomManager } from "@/features/collaboration/sync/CollaborationRoomServer";
import {
  buildCollabIndexedDbName,
  canReplayOfflineQueueOnReconnect,
} from "@/features/collaboration/sync/OfflinePersistence";
import {
  performThreeWayMerge,
  TeamCollaborationHub,
} from "@/features/collaboration/workspace/TeamWorkspaceServices";
import type { AppComponent } from "@/types";

function makeTestButton(id = "btn_checkout"): AppComponent {
  return {
    id,
    type: "button",
    name: "Checkout Button",
    parentId: null,
    locked: false,
    props: { x: 20, y: 400, w: 320, h: 48, text: "Buy", background: "#2563EB", radius: 8 },
    overrides: {},
    actions: {},
    binding: null,
  };
}

describe("Phase 11 — Real-Time Multiplayer Collaboration Engine", () => {
  it("converges concurrent independent properties, text edits, and Android/iOS overrides without overwriting peers", () => {
    const app = blankApp("LostGit Shopping", "#2563EB", "dark");
    app.screens[0]!.components.push(makeTestButton());

    const docA = applicationToCollaborativeDocument(app, new Y.Doc(), "system:init");
    const docB = new Y.Doc();
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA), "system:init");

    // Developer A changes background & height; Developer B concurrently changes radius, text & iOS override
    applyComponentPropertyPatch(docA, "btn_checkout", "shared", { background: "#16A34A", h: 56 }, "local:devA");
    applyComponentPropertyPatch(docA, "btn_checkout", "android", { radius: 12 }, "local:devA");

    applyComponentPropertyPatch(docB, "btn_checkout", "shared", { radius: 20 }, "local:devB");
    applyComponentPropertyPatch(docB, "btn_checkout", "ios", { radius: 24 }, "local:devB");
    applyCollaborativeTextEdit(docB, "btn_checkout", "Buy Now", "local:devB");

    // Exchange bidirectional CRDT deltas
    const updA = Y.encodeStateAsUpdate(docA);
    const updB = Y.encodeStateAsUpdate(docB);
    Y.applyUpdate(docA, updB, "remote:sync");
    Y.applyUpdate(docB, updA, "remote:sync");

    const matA = collaborativeDocumentToApplication(docA);
    const matB = collaborativeDocumentToApplication(docB);
    expect(matA).toEqual(matB);

    const btn = matA.screens[0]!.components.find((c) => c.id === "btn_checkout")!;
    expect(btn.props.background).toBe("#16A34A");
    expect(btn.props.h).toBe(56);
    expect(btn.props.radius).toBe(20);
    expect(btn.props.text).toBe("Buy Now");
    expect(btn.overrides.android?.radius).toBe(12);
    expect(btn.overrides.ios?.radius).toBe(24);
  });

  it("enforces per-user selective Undo without reverting unrelated collaborator modifications", () => {
    const app = blankApp("LostGit Shopping", "#2563EB", "dark");
    app.screens[0]!.components.push(makeTestButton("btn_1"), makeTestButton("btn_2"));

    const docA = applicationToCollaborativeDocument(app, new Y.Doc(), "system:init");
    const docB = new Y.Doc();
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA), "system:init");

    const undoA = createSelectiveUndoManager(docA, "userA");
    createSelectiveUndoManager(docB, "userB");

    applyComponentPropertyPatch(docA, "btn_1", "shared", { background: "#DC2626" }, "local:userA");
    applyCollaborativeTextEdit(docB, "btn_2", "User B Updated Copy", "local:userB");

    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB), "remote:sync");
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA), "remote:sync");

    // User A undoes ONLY User A's background edit; User B's text remains untouched!
    undoA.undo();
    const afterUndo = collaborativeDocumentToApplication(docA);
    expect(afterUndo.screens[0]!.components.find((c) => c.id === "btn_1")?.props.background).toBe("#2563EB");
    expect(afterUndo.screens[0]!.components.find((c) => c.id === "btn_2")?.props.text).toBe("User B Updated Copy");
  });

  it("repairs concurrent parent deletion vs child insertion cleanly without hierarchy cycles", () => {
    const app = blankApp("HierarchyTest", "#2563EB", "dark");
    const scrId = app.screens[0]!.id;
    app.screens[0]!.components.push({
      id: "container_parent",
      type: "container",
      name: "Parent Container",
      parentId: null,
      locked: false,
      props: { x: 0, y: 0, w: 320, h: 300 },
      overrides: {},
      actions: {},
      binding: null,
    });

    const docA = applicationToCollaborativeDocument(app, new Y.Doc(), "system:init");
    const docB = new Y.Doc();
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA), "system:init");

    // User A deletes Parent Container; User B concurrently inserts child pointing to Parent Container
    deleteComponentFromYDoc(docA, "container_parent", "local:userA");
    insertComponentIntoYDoc(
      docB,
      scrId,
      {
        id: "child_price",
        type: "text",
        name: "Price Label",
        parentId: "container_parent",
        locked: false,
        props: { x: 10, y: 10, w: 120, h: 24, text: "$19" },
        overrides: {},
        actions: {},
        binding: null,
      },
      "local:userB",
    );

    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB), "remote:sync");
    const repaired = collaborativeDocumentToApplication(docA);
    const child = repaired.screens[0]!.components.find((c) => c.id === "child_price")!;
    expect(child).toBeDefined();
    expect(child.parentId).toBeNull();
  });

  it("enforces server room authorization, hard locks, role revocation, restart recovery, and epoch safety", () => {
    const rooms = new CollaborationRoomManager();
    const app = blankApp("LostGit Shopping", "#2563EB", "dark");
    app.screens[0]!.components.push(makeTestButton("btn_pay"));

    const room = rooms.initOrGetRoom({ workspaceId: "ws_1", projectId: "prj_shop", initialApp: app, ownerUserId: "user_a" });
    rooms.setMemberRole(room.roomKey, "user_b", "editor");
    rooms.setMemberRole(room.roomKey, "user_e", "viewer");

    // Unauthorized User F blocked
    const denyF = rooms.connectSession({ roomKey: room.roomKey, userId: "user_f" });
    expect(denyF.ok).toBe(false);

    const connA = rooms.connectSession({ roomKey: room.roomKey, userId: "user_a" });
    const connB = rooms.connectSession({ roomKey: room.roomKey, userId: "user_b" });
    const connE = rooms.connectSession({ roomKey: room.roomKey, userId: "user_e" });
    expect(connA.ok && connB.ok && connE.ok).toBe(true);
    if (!connA.ok || !connB.ok || !connE.ok) return;

    // Viewer User E cannot push mutations
    const viewerEditDoc = applicationToCollaborativeDocument(app, new Y.Doc(), "local:user_e");
    const viewerWrite = rooms.applyAuthenticatedUpdate({
      roomKey: room.roomKey,
      sessionId: connE.session.sessionId,
      operationId: "op_viewer_illegal",
      updateBytes: Y.encodeStateAsUpdate(viewerEditDoc),
      clientEpoch: 1,
    });
    expect(viewerWrite.ok).toBe(false);

    // User A acquires hard lock on btn_pay -> blocks User B from editing btn_pay
    const lk = rooms.acquireComponentLock({
      roomKey: room.roomKey,
      sessionId: connA.session.sessionId,
      targetType: "component",
      targetId: "btn_pay",
      lockType: "hard",
      ownerName: "User A",
    });
    expect(lk.ok).toBe(true);

    const docB = new Y.Doc();
    Y.applyUpdate(docB, connB.stateVectorUpdate, "system:init");
    applyComponentPropertyPatch(docB, "btn_pay", "shared", { radius: 99 }, "local:user_b");
    const blockedByLock = rooms.applyAuthenticatedUpdate({
      roomKey: room.roomKey,
      sessionId: connB.session.sessionId,
      operationId: "op_b_locked",
      updateBytes: Y.encodeStateAsUpdate(docB),
      targetComponentIds: ["btn_pay"],
      clientEpoch: 1,
    });
    expect(blockedByLock.ok).toBe(false);

    // Release lock -> User A modifies & persists update -> survive simulated server restart!
    rooms.releaseComponentLock(room.roomKey, "user_a", "component", "btn_pay");
    const docA = new Y.Doc();
    Y.applyUpdate(docA, connA.stateVectorUpdate, "system:init");
    applyComponentPropertyPatch(docA, "btn_pay", "shared", { background: "#9333EA" }, "local:user_a");
    const ack = rooms.applyAuthenticatedUpdate({
      roomKey: room.roomKey,
      sessionId: connA.session.sessionId,
      operationId: "op_a_persisted",
      updateBytes: Y.encodeStateAsUpdate(docA),
      targetComponentIds: ["btn_pay"],
      clientEpoch: 1,
    });
    expect(ack.ok).toBe(true);

    const recoveredRoom = rooms.simulateServerRestartRecovery(room.roomKey);
    expect(recoveredRoom).not.toBeNull();
    const recoveredApp = collaborativeDocumentToApplication(recoveredRoom!.ydoc);
    expect(recoveredApp.screens[0]!.components.find((c) => c.id === "btn_pay")?.props.background).toBe("#9333EA");

    // Epoch restoration blocks stale client epoch writes
    const restoreRes = rooms.restoreDocumentWithNewEpoch(room.roomKey, app, "user_a");
    expect(restoreRes.ok).toBe(true);
    expect(restoreRes.newEpoch).toBe(2);

    const staleEpochWrite = rooms.applyAuthenticatedUpdate({
      roomKey: room.roomKey,
      sessionId: connB.session.sessionId,
      operationId: "op_stale_epoch",
      updateBytes: Y.encodeStateAsUpdate(docB),
      clientEpoch: 1,
    });
    expect(staleEpochWrite.ok).toBe(false);

    // Downgrade User B -> Viewer in active session drops write privilege immediately
    rooms.setMemberRole(room.roomKey, "user_b", "viewer");
    const connBAfter = rooms.connectSession({ roomKey: room.roomKey, userId: "user_b" });
    if (connBAfter.ok) {
      expect(hasProjectPermission(connBAfter.session.role, "edit")).toBe(false);
    }
  });

  it("handles offline cache namespacing, presence coordinates, comments/@mentions, reviews, sharing, and 3-way branching", () => {
    // Offline account & epoch isolation checks
    const db1 = buildCollabIndexedDbName({ accountId: "userA", workspaceId: "ws1", projectId: "p1", branchId: "main", documentEpoch: 1 });
    const db2 = buildCollabIndexedDbName({ accountId: "userB", workspaceId: "ws1", projectId: "p1", branchId: "main", documentEpoch: 1 });
    expect(db1).not.toBe(db2);
    expect(canReplayOfflineQueueOnReconnect({ cachedAccountId: "userA", currentAccountId: "userB", cachedEpoch: 1, serverEpoch: 1, hasEditPermission: true }).allowed).toBe(false);
    expect(canReplayOfflineQueueOnReconnect({ cachedAccountId: "userA", currentAccountId: "userA", cachedEpoch: 1, serverEpoch: 2, hasEditPermission: true }).action).toBe("require_recovery_review");

    // World cursor normalization & presence
    const world = clientToWorldCoordinates({ clientX: 250, clientY: 300, artboardRectLeft: 50, artboardRectTop: 100, zoom: 2 });
    expect(world).toEqual({ worldX: 100, worldY: 100 });
    const pm = new PresenceCoordinator();
    pm.upsertLocalOrRemotePresence({ userId: "u_a", sessionId: "s_a", displayName: "Rahul", role: "owner", activeScreenId: "scr1", activePlatform: "android", isPresenting: true });
    expect(assignCollaboratorColor("u_a")).toMatch(/^#/);
    expect(pm.resolveFollowTargetViewport("u_a")?.isPresenting).toBe(true);

    // Comments + @mentions + reviews + share links
    const hub = new TeamCollaborationHub();
    const thr = hub.addCommentThread({
      projectId: "prj_1",
      authorId: "u_d",
      authorName: "Arjun",
      authorRole: "commenter",
      targetType: "component",
      targetId: "btn_checkout",
      content: "Check padding on @user_a",
    });
    expect(thr.ok).toBe(true);
    expect(hub.listNotifications("user_a").length).toBe(1);
    expect(hub.resolveThread(thr.thread!.id, "user_a", "owner")).toBe(true);

    const rev = hub.createReviewRequest({
      projectId: "prj_1",
      revision: 10,
      reviewType: "design",
      title: "Checkout v2",
      description: "Ready",
      requestedBy: "u_c",
      assignedReviewerIds: ["user_a"],
    });
    const decOld = hub.submitReviewDecision({ reviewId: rev.id, reviewerId: "user_a", reviewerName: "Owner", currentRevision: 11, decision: "approved", notes: "ok" });
    expect(decOld.ok).toBe(false);
    expect(decOld.review?.status).toBe("superseded");

    const share = createProjectShareLink({ projectId: "prj_1", accessRole: "guest", createdBy: "user_a", ttlHours: 24 });
    expect(verifyProjectShareToken([share.record], share.rawToken).ok).toBe(true);
    share.record.revokedAt = new Date().toISOString();
    expect(verifyProjectShareToken([share.record], share.rawToken).ok).toBe(false);

    // Three-way merge auto-merges independent changes and flags real property conflicts
    const base = blankApp("Shop", "#2563EB", "dark");
    base.screens[0]!.components.push(makeTestButton("btn_1"));
    const mainApp = structuredClone(base);
    mainApp.screens[0]!.components.find((c) => c.id === "btn_1")!.props.background = "#16A34A";
    const branchApp = structuredClone(base);
    branchApp.screens[0]!.components.find((c) => c.id === "btn_1")!.props.radius = 24;

    const cleanMerge = performThreeWayMerge(base, mainApp, branchApp);
    expect(cleanMerge.canAutoMerge).toBe(true);
    expect(cleanMerge.mergedApp.screens[0]!.components.find((c) => c.id === "btn_1")?.props.background).toBe("#16A34A");
    expect(cleanMerge.mergedApp.screens[0]!.components.find((c) => c.id === "btn_1")?.props.radius).toBe(24);

    // Competing same-property conflict detection
    branchApp.screens[0]!.components.find((c) => c.id === "btn_1")!.props.background = "#EA580C";
    const conflictMerge = performThreeWayMerge(base, mainApp, branchApp);
    expect(conflictMerge.canAutoMerge).toBe(false);
    expect(conflictMerge.conflicts.some((c) => c.targetId === "btn_1.background")).toBe(true);

    // Subscription entitlement seat enforcement (Free plan = 1 editor max)
    sharedCommercialEngine.ensureWorkspaceSubscription("ws_free_collab", "INR");
    expect(checkCollaborationSeatEntitlement("ws_free_collab", 2).allowed).toBe(false);
  });
});
