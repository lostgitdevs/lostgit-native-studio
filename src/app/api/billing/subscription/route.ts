import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sharedCommercialEngine } from "@/features/billing/engine/commercialEngine";

const SubscriptionPatchZod = z.object({
  workspaceId: z.string().min(1),
  actorUserId: z.string().min(1).default("studio_user"),
  actorRole: z.enum(["owner", "admin", "editor", "viewer"]).default("owner"),
  action: z.enum(["schedule_downgrade", "cancel", "cancel_immediate"]),
  targetPlanSlug: z.enum(["free", "starter", "pro", "business"]).optional(),
  reason: z.string().max(400).optional(),
});

export async function PATCH(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON." }, { status: 400 });
  }
  const parsed = SubscriptionPatchZod.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Invalid subscription update payload." }, { status: 400 });
  }

  const d = parsed.data;
  if (d.actorRole !== "owner" && d.actorRole !== "admin") {
    return NextResponse.json({ ok: false, errorCode: "BILLING_PERMISSION_DENIED", message: "Billing admin role required." }, { status: 403 });
  }

  if (d.action === "schedule_downgrade") {
    const updated = sharedCommercialEngine.scheduleDowngrade(d.workspaceId, d.targetPlanSlug ?? "free", d.actorUserId);
    return NextResponse.json({ ok: true, subscription: updated });
  }

  const cancelled = sharedCommercialEngine.cancelSubscription(
    d.workspaceId,
    d.action === "cancel_immediate",
    d.actorUserId,
    d.reason,
  );
  return NextResponse.json({ ok: true, subscription: cancelled });
}
