import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  authorizeWorkspaceArtifactAccess,
  createArtifactShareLink,
} from "@/features/builds/artifacts/artifactStorage";
import { sharedBuildOrchestrator } from "@/features/builds/orchestrator/buildQueue";

const CreateShareSchema = z.object({
  artifactId: z.string().min(1).optional(),
  workspaceId: z.string().min(1),
  createdBy: z.string().min(1).default("studio_user"),
  ttlMinutes: z.number().int().min(5).max(1440).default(60),
  downloadLimit: z.number().int().min(1).max(100).default(20),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  if (isStudioWorker()) return unavailableOnWorker();
  const { buildId } = await context.params;
  const artifactId = req.nextUrl.searchParams.get("artifactId") ?? undefined;
  const rawToken = req.nextUrl.searchParams.get("token");
  const workspaceId = req.nextUrl.searchParams.get("workspaceId");
  const roleParam = req.nextUrl.searchParams.get("role") ?? "viewer";
  const role =
    roleParam === "owner" || roleParam === "admin" || roleParam === "editor"
      ? roleParam
      : "viewer";

  const job = sharedBuildOrchestrator.getJob(buildId);
  if (!job) {
    return NextResponse.json({ ok: false, error: "Build job not found." }, { status: 404 });
  }

  const artifact = sharedBuildOrchestrator.findArtifact(buildId, artifactId);
  if (!artifact) {
    return NextResponse.json(
      { ok: false, error: "No verified build artifact exists for this build." },
      { status: 404 },
    );
  }

  if (artifact.isSimulated || artifact.verificationStatus !== "verified") {
    return NextResponse.json(
      { ok: false, error: "Simulated or unverified build artifacts cannot be distributed." },
      { status: 403 },
    );
  }

  if (rawToken) {
    const shareResult = sharedBuildOrchestrator.consumeRegisteredShareLink(artifact.id, rawToken);
    if (!shareResult.ok) {
      return NextResponse.json({ ok: false, error: shareResult.reason }, { status: shareResult.status });
    }
    return NextResponse.json({
      ok: true,
      authorization: "share_token",
      artifact,
      remainingDownloads: shareResult.link.downloadLimit - shareResult.link.downloadCount,
    });
  }

  if (!workspaceId) {
    return NextResponse.json(
      { ok: false, error: "Either a valid share token or authorized workspaceId is required." },
      { status: 401 },
    );
  }

  const authz = authorizeWorkspaceArtifactAccess(artifact, workspaceId, role);
  if (!authz.allowed) {
    return NextResponse.json({ ok: false, error: authz.reason }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    authorization: "workspace_member",
    artifact,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  if (isStudioWorker()) return unavailableOnWorker();
  const { buildId } = await context.params;
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateShareSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid share request." },
      { status: 400 },
    );
  }

  const artifact = sharedBuildOrchestrator.findArtifact(buildId, parsed.data.artifactId);
  if (!artifact) {
    return NextResponse.json({ ok: false, error: "Artifact not found." }, { status: 404 });
  }

  if (artifact.workspaceId !== parsed.data.workspaceId) {
    return NextResponse.json({ ok: false, error: "Cross-workspace share creation denied." }, { status: 403 });
  }

  try {
    const created = createArtifactShareLink({
      artifact,
      createdBy: parsed.data.createdBy,
      ttlMinutes: parsed.data.ttlMinutes,
      downloadLimit: parsed.data.downloadLimit,
    });
    sharedBuildOrchestrator.registerShareLink(created.record);
    return NextResponse.json({
      ok: true,
      rawToken: created.rawToken,
      shareLink: {
        id: created.record.id,
        artifactId: created.record.artifactId,
        expiresAt: created.record.expiresAt,
        downloadLimit: created.record.downloadLimit,
      },
      downloadUrl: `/api/builds/${buildId}/download?artifactId=${artifact.id}&token=${encodeURIComponent(created.rawToken)}`,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Share link creation failed." },
      { status: 403 },
    );
  }
}
