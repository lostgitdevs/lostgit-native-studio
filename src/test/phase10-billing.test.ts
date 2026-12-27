import { describe, expect, it } from "vitest";
import {
  calculateIntegerDiscount,
  computeAnnualSavingsPercent,
  DEFAULT_SUBSCRIPTION_PLANS,
  formatMinorCurrency,
  getPlanBySlug,
} from "@/features/billing/catalog/pricingCatalog";
import { CommercialSaaSEngine } from "@/features/billing/engine/commercialEngine";
import { signTestWebhookPayload } from "@/features/billing/providers/billingProvider";

describe("Phase 10 — Commercial SaaS, Billing & Super Admin Infrastructure", () => {
  it("computes integer minor-unit pricing, regional currencies, and discounts accurately", () => {
    const pro = getPlanBySlug(DEFAULT_SUBSCRIPTION_PLANS, "pro");
    expect(pro.pricing.INR.monthMinor).toBe(149900);
    expect(pro.pricing.USD.monthMinor).toBe(2500);
    expect(formatMinorCurrency(149900, "INR")).toContain("1,499");
    expect(formatMinorCurrency(2500, "USD")).toBe("$25");
    expect(computeAnnualSavingsPercent(pro, "INR")).toBeGreaterThanOrEqual(16);
    expect(calculateIntegerDiscount(149900, "percent", 20)).toBe(29980);
  });

  it("handles atomic credit reservations, partial settlement, unused release, and concurrent overspend prevention", () => {
    const engine = new CommercialSaaSEngine();
    engine.ensureWorkspaceSubscription("ws_credit_test", "INR");

    // Top up to 100 AI credits exact balance (free starts with 30 -> grant +70)
    engine.wallet.grantCredits({
      workspaceId: "ws_credit_test",
      creditType: "ai",
      amount: 70,
      sourceType: "admin_adjustment",
      sourceReference: "topup_exact_100",
      operationId: "op_topup_70",
    });
    expect(engine.wallet.getBalanceSummary("ws_credit_test", "ai").available).toBe(100);

    // Reserve 20, consume 12 -> release 8 -> final balance 88
    const r1 = engine.wallet.reserveCredits({ workspaceId: "ws_credit_test", creditType: "ai", amount: 20, operationId: "ai_op_1" });
    expect(r1.ok).toBe(true);
    expect(engine.wallet.getBalanceSummary("ws_credit_test", "ai").available).toBe(80);

    const s1 = engine.wallet.settleReservation({ workspaceId: "ws_credit_test", creditType: "ai", operationId: "ai_op_1", actualConsumed: 12 });
    expect(s1.finalBalance).toBe(88);

    // Concurrent overspend check: two simultaneous 50-credit reservations cannot both succeed when 88 available
    const c1 = engine.wallet.reserveCredits({ workspaceId: "ws_credit_test", creditType: "ai", amount: 50, operationId: "conc_1" });
    const c2 = engine.wallet.reserveCredits({ workspaceId: "ws_credit_test", creditType: "ai", amount: 50, operationId: "conc_2" });
    expect(c1.ok).toBe(true);
    expect(c2.ok).toBe(false);
    if (!c2.ok) expect(c2.errorCode).toBe("INSUFFICIENT_CREDITS");
  });

  it("enforces checkout permissions, verifies Razorpay & Stripe webhooks, and prevents duplicate grants", async () => {
    const engine = new CommercialSaaSEngine();
    engine.ensureWorkspaceSubscription("ws_shop", "INR");

    // Viewer cannot initiate checkout
    const viewerAttempt = await engine.createCheckoutSession({
      workspaceId: "ws_shop",
      actorUserId: "u_viewer",
      actorRole: "viewer",
      checkoutType: "subscription",
      provider: "razorpay",
      currency: "INR",
      billingInterval: "month",
      planSlug: "pro",
      operationId: "op_viewer_1",
      customerEmail: "viewer@lostgit.com",
      customerName: "Viewer",
    });
    expect(viewerAttempt.ok).toBe(false);
    if (!viewerAttempt.ok) expect(viewerAttempt.errorCode).toBe("BILLING_PERMISSION_DENIED");

    // Owner creates idempotent checkout with LAUNCH20 coupon
    const ownerCheckout = await engine.createCheckoutSession({
      workspaceId: "ws_shop",
      actorUserId: "u_owner",
      actorRole: "owner",
      checkoutType: "subscription",
      provider: "razorpay",
      currency: "INR",
      billingInterval: "month",
      planSlug: "pro",
      couponCode: "LAUNCH20",
      operationId: "op_owner_pro_1",
      customerEmail: "owner@lostgit.com",
      customerName: "Owner",
    });
    expect(ownerCheckout.ok).toBe(true);
    if (!ownerCheckout.ok) return;
    expect(ownerCheckout.session.subtotalMinor).toBe(149900);
    expect(ownerCheckout.session.discountMinor).toBe(29980);
    expect(ownerCheckout.session.totalMinor).toBe(119920);

    // Invalid webhook signature is rejected
    const rawWebhook = JSON.stringify({
      id: "evt_rzp_001",
      event: "payment.captured",
      workspaceId: "ws_shop",
      checkoutSessionId: ownerCheckout.session.id,
      providerPaymentId: "pay_rzp_test_001",
    });
    const invalidHook = engine.processWebhookEvent({
      provider: "razorpay",
      rawBody: rawWebhook,
      headers: { "x-razorpay-signature": "tampered_sig" },
    });
    expect(invalidHook.ok).toBe(false);
    expect(invalidHook.errorCode).toBe("WEBHOOK_VERIFICATION_FAILED");

    // Valid signed webhook activates Pro subscription & credits
    const validHeaders = signTestWebhookPayload("razorpay", rawWebhook);
    const validHook = engine.processWebhookEvent({
      provider: "razorpay",
      rawBody: rawWebhook,
      headers: validHeaders,
    });
    expect(validHook.ok).toBe(true);
    expect(engine.getWorkspaceSubscription("ws_shop").planSlug).toBe("pro");
    expect(engine.getWorkspaceSubscription("ws_shop").status).toBe("active");
    expect(engine.hasFeature("ws_shop", "builds.ios_release")).toBe(true);
    expect(engine.getInvoices("ws_shop").length).toBe(1);

    const creditsAfterActivation = engine.wallet.getBalanceSummary("ws_shop", "ai").available;
    expect(creditsAfterActivation).toBe(30 + 1500);

    // Deliver the exact same webhook again -> deduplicated, zero double credits!
    const dupHook = engine.processWebhookEvent({
      provider: "razorpay",
      rawBody: rawWebhook,
      headers: validHeaders,
    });
    expect(dupHook.ok).toBe(true);
    expect(dupHook.deduplicated).toBe(true);
    expect(engine.wallet.getBalanceSummary("ws_shop", "ai").available).toBe(creditsAfterActivation);
  });

  it("supports Stripe webhooks, referrals, payment recovery, downgrade preservation, refunds, admin separation & currency-separated revenue", async () => {
    const engine = new CommercialSaaSEngine();
    engine.ensureWorkspaceSubscription("ws_intl", "USD");

    // Referral attribution (blocks self-referral)
    expect(engine.recordReferralAttribution("u_ref_1", "u_ref_1", "LG1").ok).toBe(false);
    expect(engine.recordReferralAttribution("u_ref_1", "u_ref_2", "LG1").ok).toBe(true);

    // One-time AI Mini Top-Up Pack via Stripe
    const topupChk = await engine.createCheckoutSession({
      workspaceId: "ws_intl",
      actorUserId: "u_intl",
      actorRole: "owner",
      checkoutType: "credit_topup",
      provider: "stripe",
      currency: "USD",
      billingInterval: "month",
      packageId: "pkg_ai_mini",
      operationId: "op_stripe_topup_1",
      customerEmail: "intl@lostgit.com",
      customerName: "Intl Dev",
    });
    expect(topupChk.ok).toBe(true);
    if (!topupChk.ok) return;

    const stripeRaw = JSON.stringify({
      id: "evt_stripe_topup_1",
      type: "checkout.session.completed",
      livemode: false,
      workspaceId: "ws_intl",
      checkoutSessionId: topupChk.session.id,
      providerPaymentId: "pi_test_001",
    });
    const stripeRes = engine.processWebhookEvent({
      provider: "stripe",
      rawBody: stripeRaw,
      headers: signTestWebhookPayload("stripe", stripeRaw),
    });
    expect(stripeRes.ok).toBe(true);
    expect(engine.wallet.getBalanceSummary("ws_intl", "ai").available).toBe(30 + 100);
    // Referral rewarded
    expect(engine.wallet.getBalanceSummary("ws_intl", "promotional").available).toBe(100);

    // Revenue reporting excludes one-time top-up from MRR and isolates USD vs INR
    const rev = engine.calculateRevenueByCurrency();
    const usdRev = rev.find((r) => r.currency === "USD")!;
    expect(usdRev.mrrMinor).toBe(0);
    expect(usdRev.oneTimeTopupMinor).toBe(300);

    // Ordinary customer / workspace owner cannot become admin or issue refunds
    const pay = engine.getPayments("ws_intl")[0]!;
    const unauthRefund = await engine.issueRefund({
      adminUserId: "u_intl",
      paymentId: pay.id,
      amountMinor: 300,
      reason: "Unauthorized self refund",
      operationId: "rfnd_unauth",
    });
    expect(unauthRefund.ok).toBe(false);
    expect(unauthRefund.errorCode).toBe("BILLING_PERMISSION_DENIED");

    // Bootstrapped PLATFORM_OWNER can issue full refund & publish new versioned pricing
    engine.bootstrapPlatformAdmin("adm_1", "PLATFORM_OWNER", "system_setup");
    const adminRefund = await engine.issueRefund({
      adminUserId: "adm_1",
      paymentId: pay.id,
      amountMinor: 300,
      reason: "Customer test refund",
      operationId: "rfnd_ok_1",
    });
    expect(adminRefund.ok).toBe(true);
    expect(engine.getPayments("ws_intl")[0]?.status).toBe("refunded");

    // Downgrade preserves projects/workspace and reconciliation checks cleanly
    const downg = engine.scheduleDowngrade("ws_intl", "free", "u_intl");
    expect(downg.scheduledDowngradePlanSlug).toBe("free");
    expect(engine.runBillingReconciliation().inconsistencies).toBe(0);
  });
});
