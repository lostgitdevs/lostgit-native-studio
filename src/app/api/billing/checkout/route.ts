import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sharedCommercialEngine } from "@/features/billing/engine/commercialEngine";

const CheckoutRequestZod = z.object({
  workspaceId: z.string().min(1),
  actorUserId: z.string().min(1).default("studio_user"),
  actorRole: z.enum(["owner", "admin", "editor", "viewer"]).default("owner"),
  checkoutType: z.enum(["subscription", "credit_topup"]),
  provider: z.enum(["razorpay", "stripe", "test-fixture"]).default("razorpay"),
  currency: z.enum(["INR", "USD"]).default("INR"),
  billingInterval: z.enum(["month", "year"]).default("month"),
  planSlug: z.enum(["free", "starter", "pro", "business", "enterprise"]).optional(),
  packageId: z.string().optional(),
  couponCode: z.string().optional(),
  operationId: z.string().min(6),
  customerEmail: z.string().email().default("customer@lostgit.com"),
  customerName: z.string().default("LostGit Customer"),
});

export async function GET(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  const workspaceId = req.nextUrl.searchParams.get("workspaceId") ?? "ws_default";
  const subscription = sharedCommercialEngine.getWorkspaceSubscription(workspaceId);
  const entitlements = sharedCommercialEngine.getWorkspaceEntitlements(workspaceId);

  return NextResponse.json({
    ok: true,
    billingMode: process.env.BILLING_MODE ?? "test",
    livePaymentsEnabled: process.env.LIVE_PAYMENTS_ENABLED === "true",
    subscription,
    entitlements,
    plans: sharedCommercialEngine.getPlans(),
    creditPackages: sharedCommercialEngine.getCreditPackages(),
    wallet: {
      ai: sharedCommercialEngine.wallet.getBalanceSummary(workspaceId, "ai"),
      android_build: sharedCommercialEngine.wallet.getBalanceSummary(workspaceId, "android_build"),
      ios_build: sharedCommercialEngine.wallet.getBalanceSummary(workspaceId, "ios_build"),
      promotional: sharedCommercialEngine.wallet.getBalanceSummary(workspaceId, "promotional"),
      ledger: sharedCommercialEngine.wallet.listLedger(workspaceId).slice(0, 30),
    },
    invoices: sharedCommercialEngine.getInvoices(workspaceId),
    payments: sharedCommercialEngine.getPayments(workspaceId),
    referralCode: sharedCommercialEngine.getOrCreateReferralCode(workspaceId),
  });
}

export async function POST(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, errorCode: "INVALID_PRICE", message: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CheckoutRequestZod.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, errorCode: "INVALID_PRICE", message: parsed.error.issues[0]?.message ?? "Invalid checkout request." },
      { status: 400 },
    );
  }

  const res = await sharedCommercialEngine.createCheckoutSession(parsed.data);
  if (!res.ok) {
    return NextResponse.json(res, { status: res.errorCode === "BILLING_PERMISSION_DENIED" ? 403 : 400 });
  }

  return NextResponse.json({ ok: true, session: res.session, deduplicated: res.deduplicated }, { status: 201 });
}
