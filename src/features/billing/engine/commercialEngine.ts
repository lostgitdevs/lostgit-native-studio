import {
  calculateIntegerDiscount,
  DEFAULT_CREDIT_PACKAGES,
  DEFAULT_SUBSCRIPTION_PLANS,
  getPlanBySlug,
  resolvePlanPriceMinor,
  type CreditPackageDefinition,
} from "@/features/billing/catalog/pricingCatalog";
import { AtomicCreditWallet } from "@/features/billing/engine/creditWallet";
import { getBillingProvider } from "@/features/billing/providers/billingProvider";
import type {
  BillingAuditLogEntry,
  BillingCurrency,
  BillingErrorCode,
  BillingInterval,
  BillingInvoiceRecord,
  BillingPaymentRecord,
  BillingRefundRecord,
  CheckoutSessionRecord,
  CouponDefinition,
  EntitlementKey,
  PaymentProviderId,
  PlanEntitlementConfig,
  PlanSlug,
  PlatformAdminRole,
  ReferralRecord,
  RevenueMetricsByCurrency,
  SubscriptionPlanDefinition,
  WorkspaceSubscriptionRecord,
} from "@/features/billing/types";
import { uid } from "@/utils/misc";

export interface TransactionalNotificationSinkItem {
  id: string;
  template: string;
  recipientEmail: string;
  workspaceId: string;
  dedupKey: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

export interface OperationalCostSummary {
  currency: "USD";
  estimatedAiCostCents: number;
  estimatedBuildCostCents: number;
  estimatedStorageCostCents: number;
  totalEstimatedCostCents: number;
  note: string;
}

const ADMIN_ROLE_REFUND_CAPABILITIES = new Set<PlatformAdminRole>([
  "PLATFORM_OWNER",
  "SUPER_ADMIN",
  "BILLING_ADMIN",
]);

const ADMIN_ROLE_PLAN_CAPABILITIES = new Set<PlatformAdminRole>([
  "PLATFORM_OWNER",
  "SUPER_ADMIN",
  "BILLING_ADMIN",
]);

export class CommercialSaaSEngine {
  public readonly wallet = new AtomicCreditWallet();
  private plans: SubscriptionPlanDefinition[] = structuredClone(DEFAULT_SUBSCRIPTION_PLANS);
  private packages: CreditPackageDefinition[] = structuredClone(DEFAULT_CREDIT_PACKAGES);
  private subscriptions = new Map<string, WorkspaceSubscriptionRecord>();
  private checkouts = new Map<string, CheckoutSessionRecord>();
  private checkoutOpIndex = new Map<string, string>();
  private payments: BillingPaymentRecord[] = [];
  private invoices: BillingInvoiceRecord[] = [];
  private refunds: BillingRefundRecord[] = [];
  private processedWebhookIds = new Set<string>();
  private coupons = new Map<string, CouponDefinition>();
  private referrals: ReferralRecord[] = [];
  private referralCodesByUser = new Map<string, string>();
  private auditLogs: BillingAuditLogEntry[] = [];
  private notifications: TransactionalNotificationSinkItem[] = [];
  private notificationKeys = new Set<string>();
  private platformAdmins = new Map<string, PlatformAdminRole>();
  private costRecordsCents = { ai: 0, build: 0, storage: 0 };

  constructor() {
    // Development coupon seed (test-mode only)
    this.coupons.set("LAUNCH20", {
      code: "LAUNCH20",
      campaignName: "Launch 20% Off",
      discountType: "percent",
      value: 20,
      maxRedemptions: 500,
      redemptionCount: 0,
      startsAt: "2026-01-01T00:00:00Z",
      expiresAt: "2028-01-01T00:00:00Z",
      active: true,
    });
  }

  public getPlans(includeDrafts = false): SubscriptionPlanDefinition[] {
    return includeDrafts ? [...this.plans] : this.plans.filter((p) => p.status === "active");
  }

  public getCreditPackages(): CreditPackageDefinition[] {
    return this.packages.filter((p) => p.active);
  }

  // Strictly separated from customer workspace ownership!
  public bootstrapPlatformAdmin(userId: string, role: PlatformAdminRole, actorId: string): void {
    this.platformAdmins.set(userId, role);
    this.recordAudit(actorId, undefined, "BOOTSTRAP_PLATFORM_ADMIN", "platform_admin", userId, { role });
  }

  public getPlatformAdminRole(userId: string): PlatformAdminRole | null {
    return this.platformAdmins.get(userId) ?? null;
  }

  public ensureWorkspaceSubscription(workspaceId: string, currency: BillingCurrency = "INR"): WorkspaceSubscriptionRecord {
    const existing = this.subscriptions.get(workspaceId);
    if (existing) return existing;

    const freePlan = getPlanBySlug(this.plans, "free");
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 86400 * 1000).toISOString();
    const sub: WorkspaceSubscriptionRecord = {
      id: uid("sub"),
      workspaceId,
      planSlug: "free",
      planVersion: freePlan.version,
      provider: "free",
      environment: "test",
      status: "free",
      billingInterval: "month",
      currency,
      unitAmountMinor: 0,
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: periodEnd,
      paidThrough: null,
      cancellationEffectiveAt: null,
      updatedAt: now.toISOString(),
    };
    this.subscriptions.set(workspaceId, sub);

    // Grant free monthly allowance idempotently once
    const periodKey = now.toISOString().slice(0, 7);
    this.wallet.grantCredits({
      workspaceId,
      creditType: "ai",
      amount: freePlan.entitlements["ai.monthly_credits"],
      sourceType: "free_monthly",
      sourceReference: `free_${periodKey}`,
      operationId: `init_free_ai_${workspaceId}_${periodKey}`,
      expiresAt: periodEnd,
    });
    this.wallet.grantCredits({
      workspaceId,
      creditType: "android_build",
      amount: freePlan.entitlements["builds.monthly_android_allowance"],
      sourceType: "free_monthly",
      sourceReference: `free_${periodKey}`,
      operationId: `init_free_and_${workspaceId}_${periodKey}`,
      expiresAt: periodEnd,
    });

    return sub;
  }

  public getWorkspaceSubscription(workspaceId: string): WorkspaceSubscriptionRecord {
    return this.ensureWorkspaceSubscription(workspaceId);
  }

  public getWorkspaceEntitlements(workspaceId: string): PlanEntitlementConfig {
    const sub = this.ensureWorkspaceSubscription(workspaceId);
    const inactive = sub.status === "expired" || sub.status === "unpaid" || sub.status === "cancelled";
    const effectiveSlug: PlanSlug = inactive ? "free" : sub.planSlug;
    return { ...getPlanBySlug(this.plans, effectiveSlug).entitlements };
  }

  public hasFeature(workspaceId: string, key: EntitlementKey): boolean {
    const ent = this.getWorkspaceEntitlements(workspaceId);
    const val = ent[key];
    return typeof val === "boolean" ? val : Number(val) > 0;
  }

  public checkResourceLimit(
    workspaceId: string,
    key: "projects.max_active" | "team.max_members" | "storage.max_bytes" | "builds.concurrent_limit",
    currentUsage: number,
  ): { allowed: boolean; limit: number; current: number; errorCode?: BillingErrorCode } {
    const ent = this.getWorkspaceEntitlements(workspaceId);
    const limit = Number(ent[key]);
    if (currentUsage >= limit) {
      return { allowed: false, limit, current: currentUsage, errorCode: "RESOURCE_LIMIT_REACHED" };
    }
    return { allowed: true, limit, current: currentUsage };
  }

  public validateCoupon(params: {
    code: string;
    planSlug?: PlanSlug;
    currency: BillingCurrency;
    interval: BillingInterval;
    subtotalMinor: number;
  }): { ok: true; coupon: CouponDefinition; discountMinor: number } | { ok: false; errorCode: BillingErrorCode; reason: string } {
    const clean = params.code.trim().toUpperCase();
    const coupon = this.coupons.get(clean);
    if (!coupon || !coupon.active) {
      return { ok: false, errorCode: "INVALID_COUPON", reason: "Coupon code is invalid or inactive." };
    }
    const now = Date.now();
    if (new Date(coupon.startsAt).getTime() > now) {
      return { ok: false, errorCode: "INVALID_COUPON", reason: "Coupon campaign has not started yet." };
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= now) {
      return { ok: false, errorCode: "COUPON_EXPIRED", reason: "Coupon code has expired." };
    }
    if (coupon.maxRedemptions !== undefined && coupon.redemptionCount >= coupon.maxRedemptions) {
      return { ok: false, errorCode: "INVALID_COUPON", reason: "Coupon redemption limit reached." };
    }
    if (coupon.eligiblePlans && params.planSlug && !coupon.eligiblePlans.includes(params.planSlug)) {
      return { ok: false, errorCode: "INVALID_COUPON", reason: "Coupon is not valid for the selected plan." };
    }
    if (coupon.eligibleCurrency && coupon.eligibleCurrency !== params.currency) {
      return { ok: false, errorCode: "INVALID_COUPON", reason: `Coupon applies only to ${coupon.eligibleCurrency} checkouts.` };
    }
    const discountMinor = calculateIntegerDiscount(
      params.subtotalMinor,
      coupon.discountType,
      coupon.value,
      coupon.maxDiscountMinor,
    );
    return { ok: true, coupon, discountMinor };
  }

  public async createCheckoutSession(params: {
    workspaceId: string;
    actorUserId: string;
    actorRole: "owner" | "admin" | "editor" | "viewer";
    checkoutType: "subscription" | "credit_topup";
    provider: PaymentProviderId;
    currency: BillingCurrency;
    billingInterval: BillingInterval;
    planSlug?: PlanSlug;
    packageId?: string;
    couponCode?: string;
    operationId: string;
    customerEmail: string;
    customerName: string;
    successUrl?: string;
    cancelUrl?: string;
  }): Promise<
    | { ok: true; session: CheckoutSessionRecord; deduplicated: boolean }
    | { ok: false; errorCode: BillingErrorCode; message: string }
  > {
    if (params.actorRole !== "owner" && params.actorRole !== "admin") {
      return {
        ok: false,
        errorCode: "BILLING_PERMISSION_DENIED",
        message: "Only workspace owners or billing administrators can initiate purchases.",
      };
    }

    const opKey = `${params.workspaceId}:${params.operationId}`;
    const existingId = this.checkoutOpIndex.get(opKey);
    if (existingId && this.checkouts.has(existingId)) {
      return { ok: true, session: this.checkouts.get(existingId)!, deduplicated: true };
    }

    // Resolve authoritative subtotal ONLY from catalog — ignore any client-passed amounts
    let subtotalMinor = 0;
    let description = "";
    if (params.checkoutType === "subscription") {
      const plan = getPlanBySlug(this.plans, params.planSlug ?? "pro");
      if (plan.slug === "free" || plan.slug === "enterprise") {
        return { ok: false, errorCode: "INVALID_PRICE", message: `Plan "${plan.name}" cannot be purchased via self-serve checkout.` };
      }
      subtotalMinor = resolvePlanPriceMinor(plan, params.currency, params.billingInterval);
      description = `LostGit ${plan.name} (${params.billingInterval})`;
    } else {
      const pkg = this.packages.find((p) => p.id === params.packageId && p.active);
      if (!pkg) {
        return { ok: false, errorCode: "INVALID_PRICE", message: "Credit package not found." };
      }
      subtotalMinor = pkg.pricing[params.currency];
      description = pkg.name;
    }

    let discountMinor = 0;
    let validCouponCode: string | undefined;
    if (params.couponCode) {
      const cCheck = this.validateCoupon({
        code: params.couponCode,
        planSlug: params.planSlug,
        currency: params.currency,
        interval: params.billingInterval,
        subtotalMinor,
      });
      if (!cCheck.ok) {
        return { ok: false, errorCode: cCheck.errorCode, message: cCheck.reason };
      }
      discountMinor = cCheck.discountMinor;
      validCouponCode = cCheck.coupon.code;
    }

    const totalMinor = Math.max(0, subtotalMinor - discountMinor);
    const providerAdapter = getBillingProvider(params.provider);
    const providerRes = await providerAdapter.createCheckout({
      workspaceId: params.workspaceId,
      operationId: params.operationId,
      amountMinor: totalMinor,
      currency: params.currency,
      description,
      billingInterval: params.billingInterval,
      checkoutType: params.checkoutType,
      customerEmail: params.customerEmail,
      customerName: params.customerName,
      successUrl: params.successUrl ?? "https://builder.lostgit.com/settings/subscription?status=pending",
      cancelUrl: params.cancelUrl ?? "https://builder.lostgit.com/pricing?status=cancelled",
    });

    const session: CheckoutSessionRecord = {
      id: uid("chk"),
      workspaceId: params.workspaceId,
      operationId: params.operationId,
      checkoutType: params.checkoutType,
      provider: params.provider,
      environment: "test",
      planSlug: params.planSlug,
      packageId: params.packageId,
      billingInterval: params.billingInterval,
      currency: params.currency,
      subtotalMinor,
      discountMinor,
      totalMinor,
      couponCode: validCouponCode,
      status: "pending",
      providerSessionReference: providerRes.providerSessionId,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    this.checkouts.set(session.id, session);
    this.checkoutOpIndex.set(opKey, session.id);
    this.recordAudit(params.actorUserId, params.workspaceId, "CHECKOUT_CREATED", "checkout_session", session.id, {
      provider: params.provider,
      totalMinor,
      currency: params.currency,
    });
    return { ok: true, session, deduplicated: false };
  }

  /**
   * Authoritative webhook verification & idempotent state transition pipeline.
   */
  public processWebhookEvent(params: {
    provider: "razorpay" | "stripe";
    rawBody: string;
    headers: Record<string, string | undefined>;
  }): { ok: boolean; deduplicated?: boolean; errorCode?: BillingErrorCode; message: string } {
    const adapter = getBillingProvider(params.provider);
    const verified = adapter.verifyWebhook(params.rawBody, params.headers);
    if (!verified.verified) {
      return { ok: false, errorCode: "WEBHOOK_VERIFICATION_FAILED", message: verified.reason ?? "Signature verification failed." };
    }

    const evtKey = `${verified.provider}:${verified.environment}:${verified.providerEventId}`;
    if (this.processedWebhookIds.has(evtKey)) {
      return { ok: true, deduplicated: true, message: "Duplicate webhook event ignored safely." };
    }
    this.processedWebhookIds.add(evtKey);

    const p = verified.payload as {
      workspaceId?: string;
      checkoutSessionId?: string;
      providerPaymentId?: string;
      providerSubscriptionId?: string;
      event?: string;
      type?: string;
    };
    const eventType = verified.eventType;
    const workspaceId = p.workspaceId ?? "";
    const session = p.checkoutSessionId ? this.checkouts.get(p.checkoutSessionId) : undefined;

    if (eventType === "payment.captured" || eventType === "invoice.paid" || eventType === "checkout.session.completed") {
      const targetWs = session?.workspaceId ?? workspaceId;
      if (!targetWs) {
        return { ok: false, errorCode: "WEBHOOK_VERIFICATION_FAILED", message: "Webhook missing workspace target." };
      }
      const payId = p.providerPaymentId ?? `pay_${verified.providerEventId}`;
      const existingPay = this.payments.find((x) => x.provider === verified.provider && x.providerPaymentId === payId);
      if (existingPay && existingPay.status === "captured") {
        return { ok: true, deduplicated: true, message: "Payment already settled." };
      }

      if (session) {
        session.status = "completed";
        if (session.couponCode) {
          const c = this.coupons.get(session.couponCode);
          if (c) c.redemptionCount += 1;
        }
      }

      const amountMinor = session?.totalMinor ?? 0;
      const currency: BillingCurrency = session?.currency ?? "INR";
      const payment: BillingPaymentRecord = {
        id: uid("pay"),
        workspaceId: targetWs,
        checkoutSessionId: session?.id,
        provider: verified.provider,
        providerPaymentId: payId,
        environment: verified.environment,
        amountMinor,
        refundedMinor: 0,
        currency,
        status: "captured",
        capturedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      this.payments.push(payment);

      // Issue immutable billing receipt snapshot
      this.invoices.push({
        id: uid("inv"),
        workspaceId: targetWs,
        invoiceNumber: `LG-${new Date().getFullYear()}-${String(this.invoices.length + 1).padStart(5, "0")}`,
        provider: verified.provider,
        documentKind: session?.checkoutType === "subscription" ? "subscription_invoice" : "payment_receipt",
        description: session?.checkoutType === "subscription"
          ? `LostGit ${session.planSlug?.toUpperCase()} Subscription (${session.billingInterval})`
          : `Credit Top-Up (${session?.packageId ?? "pack"})`,
        currency,
        subtotalMinor: session?.subtotalMinor ?? amountMinor,
        discountMinor: session?.discountMinor ?? 0,
        taxMinor: 0,
        totalMinor: amountMinor,
        status: "paid",
        issuedAt: new Date().toISOString(),
      });

      if (session?.checkoutType === "subscription" && session.planSlug) {
        this.activatePaidSubscription(targetWs, session.planSlug, session.billingInterval, currency, verified.provider, p.providerSubscriptionId, payment.id);
      } else if (session?.checkoutType === "credit_topup" && session.packageId) {
        const pkg = this.packages.find((k) => k.id === session.packageId);
        if (pkg) {
          this.wallet.grantCredits({
            workspaceId: targetWs,
            creditType: pkg.creditType,
            amount: pkg.quantity,
            sourceType: "topup_purchase",
            sourceReference: payment.id,
            operationId: `topup_${payment.id}`,
            expiresAt: new Date(Date.now() + pkg.validityDays * 86400 * 1000).toISOString(),
          });
        }
      }

      this.qualifyReferralIfEligible(targetWs, payment.id);
      this.emitNotification("payment_received", targetWs, `pay_${payment.id}`, { paymentId: payment.id, amountMinor, currency });
      return { ok: true, message: "Verified payment webhook settled cleanly." };
    }

    if (eventType === "invoice.payment_failed" || eventType === "subscription.pending") {
      if (workspaceId) {
        const sub = this.ensureWorkspaceSubscription(workspaceId);
        sub.status = "past_due";
        sub.updatedAt = new Date().toISOString();
        this.emitNotification("payment_failed", workspaceId, `fail_${verified.providerEventId}`, { subId: sub.id });
      }
      return { ok: true, message: "Subscription transitioned to past_due payment recovery." };
    }

    return { ok: true, message: `Processed webhook event ${eventType}.` };
  }

  private activatePaidSubscription(
    workspaceId: string,
    planSlug: PlanSlug,
    interval: BillingInterval,
    currency: BillingCurrency,
    provider: PaymentProviderId,
    providerSubId: string | undefined,
    paymentId: string,
  ): void {
    const plan = getPlanBySlug(this.plans, planSlug);
    const sub = this.ensureWorkspaceSubscription(workspaceId, currency);
    const wasRecovered = sub.status === "past_due" || sub.status === "grace_period";
    const now = Date.now();
    const periodDays = interval === "year" ? 365 : 30;
    const periodEnd = new Date(now + periodDays * 86400 * 1000).toISOString();

    sub.planSlug = planSlug;
    sub.planVersion = plan.version;
    sub.provider = provider;
    sub.providerSubscriptionId = providerSubId ?? sub.providerSubscriptionId ?? uid("psub");
    sub.status = "active";
    sub.billingInterval = interval;
    sub.currency = currency;
    sub.unitAmountMinor = resolvePlanPriceMinor(plan, currency, interval);
    sub.currentPeriodStart = new Date(now).toISOString();
    sub.currentPeriodEnd = periodEnd;
    sub.paidThrough = periodEnd;
    sub.cancellationEffectiveAt = null;
    sub.updatedAt = new Date(now).toISOString();

    // Grant plan monthly allowances idempotently keyed to paymentId so recovery does not double grant
    const grantRef = wasRecovered ? `${paymentId}_recovery` : paymentId;
    this.wallet.grantCredits({
      workspaceId,
      creditType: "ai",
      amount: plan.entitlements["ai.monthly_credits"],
      sourceType: "paid_subscription",
      sourceReference: grantRef,
      operationId: `sub_ai_${grantRef}`,
      expiresAt: periodEnd,
    });
    if (plan.entitlements["builds.monthly_android_allowance"] > 0) {
      this.wallet.grantCredits({
        workspaceId,
        creditType: "android_build",
        amount: plan.entitlements["builds.monthly_android_allowance"],
        sourceType: "paid_subscription",
        sourceReference: grantRef,
        operationId: `sub_and_${grantRef}`,
        expiresAt: periodEnd,
      });
    }
    if (plan.entitlements["builds.monthly_ios_allowance"] > 0) {
      this.wallet.grantCredits({
        workspaceId,
        creditType: "ios_build",
        amount: plan.entitlements["builds.monthly_ios_allowance"],
        sourceType: "paid_subscription",
        sourceReference: grantRef,
        operationId: `sub_ios_${grantRef}`,
        expiresAt: periodEnd,
      });
    }
  }

  public scheduleDowngrade(workspaceId: string, targetPlan: PlanSlug, actorUserId: string): WorkspaceSubscriptionRecord {
    const sub = this.ensureWorkspaceSubscription(workspaceId);
    sub.scheduledDowngradePlanSlug = targetPlan;
    sub.updatedAt = new Date().toISOString();
    // Preserves ALL workspace projects, members & assets intact!
    this.recordAudit(actorUserId, workspaceId, "SUBSCRIPTION_DOWNGRADE_SCHEDULED", "subscription", sub.id, { targetPlan });
    return sub;
  }

  public cancelSubscription(workspaceId: string, immediate: boolean, actorUserId: string, reason?: string): WorkspaceSubscriptionRecord {
    const sub = this.ensureWorkspaceSubscription(workspaceId);
    const nowIso = new Date().toISOString();
    if (immediate || sub.status === "free") {
      sub.status = "cancelled";
      sub.cancellationEffectiveAt = nowIso;
    } else {
      sub.status = "cancellation_scheduled";
      sub.cancellationEffectiveAt = sub.currentPeriodEnd ?? nowIso;
    }
    sub.updatedAt = nowIso;
    this.recordAudit(actorUserId, workspaceId, "SUBSCRIPTION_CANCELLED", "subscription", sub.id, { immediate, reason });
    this.emitNotification("subscription_cancelled", workspaceId, `cancel_${sub.id}_${immediate}`, { effectiveAt: sub.cancellationEffectiveAt });
    return sub;
  }

  public async issueRefund(params: {
    adminUserId: string;
    paymentId: string;
    amountMinor: number;
    reason: string;
    operationId: string;
  }): Promise<{ ok: boolean; refund?: BillingRefundRecord; errorCode?: BillingErrorCode; message: string }> {
    const role = this.getPlatformAdminRole(params.adminUserId);
    if (!role || !ADMIN_ROLE_REFUND_CAPABILITIES.has(role)) {
      return { ok: false, errorCode: "BILLING_PERMISSION_DENIED", message: "Platform Billing Admin authorization required to issue refunds." };
    }

    const dup = this.refunds.find((r) => r.paymentId === params.paymentId && r.operationId === params.operationId);
    if (dup) {
      return { ok: true, refund: dup, message: "Idempotent refund returned." };
    }

    const payment = this.payments.find((p) => p.id === params.paymentId);
    if (!payment || payment.status === "failed") {
      return { ok: false, errorCode: "REFUND_FAILED", message: "Captured payment not found." };
    }

    const remaining = payment.amountMinor - payment.refundedMinor;
    const reqMinor = Math.trunc(params.amountMinor);
    if (reqMinor <= 0 || reqMinor > remaining) {
      return { ok: false, errorCode: "REFUND_FAILED", message: `Refund amount exceeds remaining refundable balance (${remaining}).` };
    }

    const providerRes = await getBillingProvider(payment.provider).refundPayment({
      providerPaymentId: payment.providerPaymentId,
      amountMinor: reqMinor,
      currency: payment.currency,
      operationId: params.operationId,
      reason: params.reason,
    });

    const refund: BillingRefundRecord = {
      id: uid("rfnd"),
      paymentId: payment.id,
      workspaceId: payment.workspaceId,
      operationId: params.operationId,
      providerRefundId: providerRes.providerRefundId,
      amountMinor: reqMinor,
      currency: payment.currency,
      reason: params.reason,
      status: providerRes.ok ? providerRes.status : "failed",
      requestedBy: params.adminUserId,
      createdAt: new Date().toISOString(),
      completedAt: providerRes.ok && providerRes.status === "succeeded" ? new Date().toISOString() : undefined,
    };
    this.refunds.push(refund);

    if (providerRes.ok) {
      payment.refundedMinor += reqMinor;
      payment.status = payment.refundedMinor >= payment.amountMinor ? "refunded" : "partially_refunded";
      // Reverse referral reward if the qualifying payment was refunded
      for (const ref of this.referrals) {
        if (ref.status === "rewarded") {
          ref.status = "reversed";
        }
      }
      this.recordAudit(params.adminUserId, payment.workspaceId, "REFUND_ISSUED", "refund", refund.id, {
        amountMinor: reqMinor,
        currency: payment.currency,
      });
    }

    return providerRes.ok
      ? { ok: true, refund, message: "Refund processed." }
      : { ok: false, errorCode: "REFUND_FAILED", message: providerRes.errorMessage ?? "Refund failed." };
  }

  // Referrals (anti-self-referral enforced)
  public getOrCreateReferralCode(userId: string): string {
    if (!this.referralCodesByUser.has(userId)) {
      this.referralCodesByUser.set(userId, `LG${userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`);
    }
    return this.referralCodesByUser.get(userId)!;
  }

  public recordReferralAttribution(referringUserId: string, referredUserId: string, code: string): { ok: boolean; error?: string } {
    if (referringUserId === referredUserId) {
      return { ok: false, error: "Self-referrals are not eligible for rewards." };
    }
    if (this.referrals.some((r) => r.referredUserId === referredUserId)) {
      return { ok: false, error: "User has already been attributed." };
    }
    this.referrals.push({
      id: uid("ref"),
      referringUserId,
      referredUserId,
      referralCode: code,
      status: "signed_up",
      rewardCreditsGranted: 0,
    });
    return { ok: true };
  }

  private qualifyReferralIfEligible(workspaceId: string, paymentId: string): void {
    const pending = this.referrals.find((r) => r.status === "signed_up");
    if (!pending) return;
    pending.status = "rewarded";
    pending.qualifiedAt = new Date().toISOString();
    pending.rewardedAt = new Date().toISOString();
    pending.rewardCreditsGranted = 100;
    this.wallet.grantCredits({
      workspaceId,
      creditType: "promotional",
      amount: 100,
      sourceType: "referral_reward",
      sourceReference: paymentId,
      operationId: `ref_reward_${pending.id}`,
      expiresAt: new Date(Date.now() + 90 * 86400 * 1000).toISOString(),
    });
  }

  public adminUpdatePlanDraftOrPublish(params: {
    adminUserId: string;
    planSlug: PlanSlug;
    inrMonthMinor?: number;
    usdMonthMinor?: number;
  }): { ok: boolean; plan?: SubscriptionPlanDefinition; errorCode?: BillingErrorCode } {
    const role = this.getPlatformAdminRole(params.adminUserId);
    if (!role || !ADMIN_ROLE_PLAN_CAPABILITIES.has(role)) {
      return { ok: false, errorCode: "BILLING_PERMISSION_DENIED" };
    }
    const idx = this.plans.findIndex((p) => p.slug === params.planSlug);
    if (idx === -1) return { ok: false };
    const existing = this.plans[idx]!;
    const nextPlan: SubscriptionPlanDefinition = {
      ...existing,
      version: existing.version + 1,
      pricing: {
        INR: {
          monthMinor: params.inrMonthMinor ?? existing.pricing.INR.monthMinor,
          yearMinor: (params.inrMonthMinor ?? existing.pricing.INR.monthMinor) * 10,
        },
        USD: {
          monthMinor: params.usdMonthMinor ?? existing.pricing.USD.monthMinor,
          yearMinor: (params.usdMonthMinor ?? existing.pricing.USD.monthMinor) * 10,
        },
      },
    };
    // Updates catalog version cleanly for NEW checkouts; existing active subscribers retain their contracted `unitAmountMinor` & `planVersion`!
    this.plans[idx] = nextPlan;
    this.recordAudit(params.adminUserId, undefined, "PLAN_VERSION_PUBLISHED", "plan", nextPlan.slug, {
      version: nextPlan.version,
    });
    return { ok: true, plan: nextPlan };
  }

  public recordOperationalCostCents(category: "ai" | "build" | "storage", cents: number): void {
    this.costRecordsCents[category] += Math.max(0, Math.trunc(cents));
  }

  public getEstimatedOperationalCosts(): OperationalCostSummary {
    return {
      currency: "USD",
      estimatedAiCostCents: this.costRecordsCents.ai,
      estimatedBuildCostCents: this.costRecordsCents.build,
      estimatedStorageCostCents: this.costRecordsCents.storage,
      totalEstimatedCostCents:
        this.costRecordsCents.ai + this.costRecordsCents.build + this.costRecordsCents.storage,
      note: "Estimated operational expenses normalized to USD minor units; excludes formal tax accounting.",
    };
  }

  public calculateRevenueByCurrency(): RevenueMetricsByCurrency[] {
    const currencies: BillingCurrency[] = ["INR", "USD"];
    return currencies.map((cur) => {
      let mrrMinor = 0;
      let activePaidSubscriptions = 0;
      for (const sub of this.subscriptions.values()) {
        if (sub.currency !== cur) continue;
        if (sub.status === "active" || sub.status === "cancellation_scheduled") {
          activePaidSubscriptions++;
          const monthlyNorm =
            sub.billingInterval === "year" ? Math.floor(sub.unitAmountMinor / 12) : sub.unitAmountMinor;
          mrrMinor += monthlyNorm;
        }
      }

      let grossCollectedMinor = 0;
      let oneTimeTopupMinor = 0;
      let refundedMinor = 0;
      for (const pay of this.payments) {
        if (pay.currency !== cur) continue;
        if (pay.status === "captured" || pay.status === "refunded" || pay.status === "partially_refunded") {
          grossCollectedMinor += pay.amountMinor;
          refundedMinor += pay.refundedMinor;
          const sess = pay.checkoutSessionId ? this.checkouts.get(pay.checkoutSessionId) : undefined;
          if (sess?.checkoutType === "credit_topup") {
            oneTimeTopupMinor += pay.amountMinor;
          }
        }
      }

      return {
        currency: cur,
        mrrMinor,
        arrMinor: mrrMinor * 12,
        grossCollectedMinor,
        oneTimeTopupMinor,
        refundedMinor,
        netCollectionsMinor: Math.max(0, grossCollectedMinor - refundedMinor),
        activePaidSubscriptions,
      };
    });
  }

  public runBillingReconciliation(): {
    checkedPayments: number;
    inconsistencies: number;
    expiredReservationsCleaned: number;
  } {
    let inconsistencies = 0;
    for (const pay of this.payments) {
      if (pay.status === "captured" && pay.checkoutSessionId) {
        const sess = this.checkouts.get(pay.checkoutSessionId);
        if (sess && sess.status !== "completed") inconsistencies++;
      }
    }
    const nowMs = Date.now();
    let expiredReservationsCleaned = 0;
    for (const r of this.wallet.listReservations()) {
      if (r.status === "reserved" && new Date(r.expiresAt).getTime() <= nowMs) {
        this.wallet.releaseReservation({
          workspaceId: r.workspaceId,
          creditType: r.creditType,
          operationId: r.operationId,
          reason: "reconciliation_expired",
        });
        expiredReservationsCleaned++;
      }
    }
    return {
      checkedPayments: this.payments.length,
      inconsistencies,
      expiredReservationsCleaned,
    };
  }

  public getInvoices(workspaceId?: string): BillingInvoiceRecord[] {
    return workspaceId ? this.invoices.filter((i) => i.workspaceId === workspaceId) : [...this.invoices];
  }
  public getPayments(workspaceId?: string): BillingPaymentRecord[] {
    return workspaceId ? this.payments.filter((p) => p.workspaceId === workspaceId) : [...this.payments];
  }
  public getRefunds(): BillingRefundRecord[] {
    return [...this.refunds];
  }
  public getAuditLogs(): BillingAuditLogEntry[] {
    return [...this.auditLogs].reverse();
  }
  public getNotifications(): TransactionalNotificationSinkItem[] {
    return [...this.notifications];
  }

  private recordAudit(
    actorUserId: string,
    workspaceId: string | undefined,
    action: string,
    entityType: string,
    entityId: string,
    sanitizedMetadata: Record<string, unknown>,
  ): void {
    this.auditLogs.push({
      id: uid("aud"),
      actorUserId,
      workspaceId,
      action,
      entityType,
      entityId,
      sanitizedMetadata,
      createdAt: new Date().toISOString(),
    });
  }

  private emitNotification(
    template: string,
    workspaceId: string,
    dedupKey: string,
    payload: Record<string, unknown>,
  ): void {
    if (this.notificationKeys.has(dedupKey)) return;
    this.notificationKeys.add(dedupKey);
    this.notifications.push({
      id: uid("mail"),
      template,
      recipientEmail: `billing+${workspaceId}@lostgit.com`,
      workspaceId,
      dedupKey,
      createdAt: new Date().toISOString(),
      payload,
    });
  }
}

export const sharedCommercialEngine = new CommercialSaaSEngine();
