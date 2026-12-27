import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { collaborativeDocumentToApplication } from "@/features/collaboration/core/CollaborativeDocument";
import { createProjectShareLink } from "@/features/collaboration/permissions/CollaborationPermissions";
import { sharedCollaborationRooms } from "@/features/collaboration/sync/CollaborationRoomServer";
import { sharedTeamHub } from "@/features/collaboration/workspace/TeamWorkspaceServices";
import type { ProjectRole } from "@/features/collaboration/types";

const CollabActionZod = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("comment"),
    projectId: z.string().min(1),
    authorId: z.string().min(1),
    authorName: z.string().min(1),
    authorRole: z.enum(["owner", "admin", "editor", "commenter", "viewer", "guest"]),
    targetType: z.enum(["project", "screen", "component", "canvas", "workflow", "ai_proposal", "build"]),
    targetId: z.string().min(1),
    content: z.string().min(1).max(2000),
  }),
  z.object({
    action: z.literal("resolve_thread"),
    threadId: z.string().min(1),
    userId: z.string().min(1),
    role: z.enum(["owner", "admin", "editor", "commenter", "viewer", "guest"]),
  }),
  z.object({
    action: z.literal("chat"),
    projectId: z.string().min(1),
    authorId: z.string().min(1),
    authorName: z.string().min(1),
    role: z.enum(["owner", "admin", "editor", "commenter", "viewer", "guest"]),
    message: z.string().min(1).max(2000),
  }),
  z.object({
    action: z.literal("share_link"),
    projectId: z.string().min(1),
    createdBy: z.string().min(1),
    accessRole: z.enum(["editor", "commenter", "viewer", "guest"]),
    ttlHours: z.number().int().min(1).max(720).default(72),
  }),
  z.object({
    action: z.literal("lock"),
    roomKey: z.string().min(1),
    sessionId: z.string().min(1),
    targetType: z.enum(["component", "screen", "workflow"]),
    targetId: z.string().min(1),
    lockType: z.enum(["soft", "hard"]),
    ownerName: z.string().min(1),
  }),
]);

export async function GET(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  const projectId = req.nextUrl.searchParams.get("projectId") ?? "prj_atelier";
  const workspaceId = req.nextUrl.searchParams.get("workspaceId") ?? "ws_default";
  const roomKey = sharedCollaborationRooms.buildRoomKey(workspaceId, projectId, "main");
  const room = sharedCollaborationRooms.connectSession({ roomKey, userId: "local_host" });

  return NextResponse.json({
    ok: true,
    projectId,
    threads: sharedTeamHub.listThreads(projectId),
    chat: sharedTeamHub.listChat(projectId),
    reviews: sharedTeamHub.listReviews(projectId),
    branches: sharedTeamHub.listBranches(projectId),
    notifications: sharedTeamHub.listNotifications(),
    roomDocument: room.ok ? collaborativeDocumentToApplication(sharedCollaborationRooms.initOrGetRoom({ workspaceId, projectId, initialApp: { schemaVersion: 1, name: "App", theme: { mode: "dark", primary: "#8B5CF6", font: "Geist" }, initialScreenId: "s1", screens: [{ id: "s1", name: "Home", components: [] }], navigation: { type: "stack", routes: [] }, variables: [], workflows: [] }, ownerUserId: "local_host" }).ydoc) : null,
  });
}

export async function POST(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON." }, { status: 400 });
  }
  const parsed = CollabActionZod.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: parsed.error.issues[0]?.message ?? "Invalid payload." }, { status: 400 });
  }
  const d = parsed.data;
  if (d.action === "comment") {
    const res = sharedTeamHub.addCommentThread({ ...d, authorRole: d.authorRole as ProjectRole });
    return NextResponse.json(res, { status: res.ok ? 201 : 403 });
  }
  if (d.action === "resolve_thread") {
    const ok = sharedTeamHub.resolveThread(d.threadId, d.userId, d.role as ProjectRole);
    return NextResponse.json({ ok });
  }
  if (d.action === "chat") {
    const res = sharedTeamHub.postChatMessage({ ...d, role: d.role as ProjectRole });
    return NextResponse.json(res, { status: res.ok ? 201 : 403 });
  }
  if (d.action === "share_link") {
    const link = createProjectShareLink(d);
    return NextResponse.json({ ok: true, shareId: link.record.id, expiresAt: link.record.expiresAt, tokenPreview: link.rawToken });
  }
  const lk = sharedCollaborationRooms.acquireComponentLock(d);
  return NextResponse.json(lk, { status: lk.ok ? 200 : 409 });
}
