import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sharedBuildOrchestrator } from "@/features/builds/orchestrator/buildQueue";

const PatchBuildSchema = z.object({
  action: z.enum(["cancel"]),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  if (isStudioWorker()) return unavailableOnWorker();
  const { buildId } = await context.params;
  const job = sharedBuildOrchestrator.getJob(buildId);
  if (!job) {
    return NextResponse.json({ ok: false, error: "Build job not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, job });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  if (isStudioWorker()) return unavailableOnWorker();
  const { buildId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = PatchBuildSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Unsupported build action." }, { status: 400 });
  }
  const result = sharedBuildOrchestrator.cancelBuildJob(buildId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.reason }, { status: 409 });
  }
  return NextResponse.json({ ok: true, status: result.status });
}
