import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sharedCommercialEngine } from "@/features/billing/engine/commercialEngine";

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("refund"),
    adminUserId: z.string().min(1),
    paymentId: z.string().min(1),
    amountMinor: z.number().int().positive(),
    reason: z.string().min(2),
    operationId: z.string().min(4),
  }),
  z.object({
    action: z.literal("adjust_credits"),
    adminUserId: z.string().min(1),
    workspaceId: z.string().min(1),
    creditType: z.enum(["ai", "android_build", "ios_build", "promotional"]),
    deltaAmount: z.number().int(),
    reason: z.string().min(2),
    operationId: z.string().min(4),
  }),
  z.object({
    action: z.literal("publish_plan_price"),
    adminUserId: z.string().min(1),
    planSlug: z.enum(["starter", "pro", "business"]),
    inrMonthMinor: z.number().int().min(0).optional(),
    usdMonthMinor: z.number().int().min(0).optional(),
  }),
  z.object({
    action: z.literal("reconcile"),
    adminUserId: z.string().min(1),
  }),
  z.object({
    action: z.literal("dev_bootstrap_owner"),
    adminUserId: z.string().min(1),
  }),
]);

export async function GET(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  const actorId = req.nextUrl.searchParams.get("adminUserId") ?? "";
  const role = actorId ? sharedCommercialEngine.getPlatformAdminRole(actorId) : null;
  if (!role) {
    return NextResponse.json(
      { ok: false, errorCode: "BILLING_PERMISSION_DENIED", message: "Authorized Platform Admin role required." },
      { status: 403 },
    );
  }

  return NextResponse.json({
    ok: true,
    adminRole: role,
    revenueByCurrency: sharedCommercialEngine.calculateRevenueByCurrency(),
    operationalCosts: sharedCommercialEngine.getEstimatedOperationalCosts(),
    payments: sharedCommercialEngine.getPayments(),
    refunds: sharedCommercialEngine.getRefunds(),
    invoices: sharedCommercialEngine.getInvoices(),
    plans: sharedCommercialEngine.getPlans(true),
    auditLogs: sharedCommercialEngine.getAuditLogs().slice(0, 50),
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

  const parsed = AdminActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: parsed.error.issues[0]?.message ?? "Invalid admin action." }, { status: 400 });
  }

  const data = parsed.data;
  if (data.action === "dev_bootstrap_owner") {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_ADMIN_BOOTSTRAP !== "true") {
      return NextResponse.json({ ok: false, message: "Dev bootstrap disabled in production." }, { status: 403 });
    }
    sharedCommercialEngine.bootstrapPlatformAdmin(data.adminUserId, "PLATFORM_OWNER", data.adminUserId);
    return NextResponse.json({ ok: true, role: "PLATFORM_OWNER" });
  }

  const role = sharedCommercialEngine.getPlatformAdminRole(data.adminUserId);
  if (!role) {
    return NextResponse.json({ ok: false, errorCode: "BILLING_PERMISSION_DENIED", message: "Unauthorized platform admin." }, { status: 403 });
  }

  if (data.action === "refund") {
    const res = await sharedCommercialEngine.issueRefund(data);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (data.action === "adjust_credits") {
    if (role !== "PLATFORM_OWNER" && role !== "SUPER_ADMIN" && role !== "BILLING_ADMIN") {
      return NextResponse.json({ ok: false, errorCode: "BILLING_PERMISSION_DENIED", message: "Insufficient admin role for credit adjustment." }, { status: 403 });
    }
    const res = sharedCommercialEngine.wallet.recordAdjustmentOrReversal({
      workspaceId: data.workspaceId,
      creditType: data.creditType,
      deltaAmount: data.deltaAmount,
      transactionType: "adjustment",
      operationId: data.operationId,
      sourceReference: data.reason,
      actorUserId: data.adminUserId,
    });
    return NextResponse.json(res);
  }

  if (data.action === "publish_plan_price") {
    const res = sharedCommercialEngine.adminUpdatePlanDraftOrPublish(data);
    return NextResponse.json(res, { status: res.ok ? 200 : 403 });
  }

  const recon = sharedCommercialEngine.runBillingReconciliation();
  return NextResponse.json({ ok: true, reconciliation: recon });
}
