/**
 * LostGit Native Studio — Phase 10 Commercial SaaS, Subscription, Billing, Entitlement & Admin Types.
 * All financial values use integer minor units (paise / cents) paired with explicit ISO currency codes.
 */

export type BillingCurrency = "INR" | "USD";
export type BillingInterval = "month" | "year" | "custom";
export type PaymentProviderId = "razorpay" | "stripe" | "test-fixture";
export type BillingEnvironment = "test" | "live";

export type PlanSlug = "free" | "starter" | "pro" | "business" | "enterprise";

export type SubscriptionLifecycleStatus =
  | "free"
  | "pending"
  | "trialing"
  | "active"
  | "past_due"
  | "grace_period"
  | "paused"
  | "cancellation_scheduled"
  | "cancelled"
  | "expired"
  | "unpaid";

export type CreditType = "ai" | "android_build" | "ios_build" | "promotional";
export type CreditLedgerTxType =
  | "grant"
  | "reservation"
  | "settlement"
  | "release"
  | "expiration"
  | "reversal"
  | "adjustment";

export type PlatformAdminRole =
  | "PLATFORM_OWNER"
  | "SUPER_ADMIN"
  | "BILLING_ADMIN"
  | "SUPPORT_ADMIN"
  | "OPERATIONS_ADMIN"
  | "ANALYST";

export type BillingErrorCode =
  | "BILLING_NOT_CONFIGURED"
  | "PROVIDER_UNAVAILABLE"
  | "CHECKOUT_EXPIRED"
  | "CHECKOUT_ALREADY_COMPLETED"
  | "INVALID_PRICE"
  | "INVALID_CURRENCY"
  | "INVALID_COUPON"
  | "COUPON_EXPIRED"
  | "PAYMENT_PENDING"
  | "PAYMENT_FAILED"
  | "PAYMENT_ACTION_REQUIRED"
  | "SUBSCRIPTION_INACTIVE"
  | "SUBSCRIPTION_PAST_DUE"
  | "INSUFFICIENT_CREDITS"
  | "RESOURCE_LIMIT_REACHED"
  | "RESERVATION_EXPIRED"
  | "DUPLICATE_OPERATION"
  | "REFUND_PENDING"
  | "REFUND_FAILED"
  | "WEBHOOK_VERIFICATION_FAILED"
  | "BILLING_PERMISSION_DENIED";

export interface PlanEntitlementConfig {
  "projects.max_active": number;
  "storage.max_bytes": number;
  "team.max_members": number;
  "ai.enabled": boolean;
  "ai.monthly_credits": number;
  "ai.advanced_models": boolean;
  "ai.vision_enabled": boolean;
  "ai.sketch_enabled": boolean;
  "ai.max_concurrency": number;
  "exports.android_source": boolean;
  "exports.ios_source": boolean;
  "exports.custom_code": boolean;
  "builds.android_debug": boolean;
  "builds.android_release": boolean;
  "builds.android_bundle": boolean;
  "builds.ios_simulator": boolean;
  "builds.ios_release": boolean;
  "builds.monthly_android_allowance": number;
  "builds.monthly_ios_allowance": number;
  "builds.concurrent_limit": number;
  "builds.priority": boolean;
  "builds.artifact_retention_days": number;
  "integrations.supabase": boolean;
  "integrations.firebase": boolean;
  "integrations.rest": boolean;
  "integrations.graphql": boolean;
  "branding.remove_watermark": boolean;
  "branding.custom_branding": boolean;
  "collaboration.enabled": boolean;
  "collaboration.max_editors": number;
  "collaboration.version_history_days": number;
}

export type EntitlementKey = keyof PlanEntitlementConfig;

export interface SubscriptionPlanDefinition {
  id: string;
  slug: PlanSlug;
  name: string;
  description: string;
  recommended?: boolean;
  displayOrder: number;
  version: number;
  status: "draft" | "active" | "archived";
  visibility: "public" | "hidden" | "enterprise_only";
  pricing: {
    INR: { monthMinor: number; yearMinor: number };
    USD: { monthMinor: number; yearMinor: number };
  };
  entitlements: PlanEntitlementConfig;
  supportedProviders: PaymentProviderId[];
}

export interface WorkspaceSubscriptionRecord {
  id: string;
  workspaceId: string;
  planSlug: PlanSlug;
  planVersion: number;
  provider: PaymentProviderId | "free";
  providerSubscriptionId?: string;
  environment: BillingEnvironment;
  status: SubscriptionLifecycleStatus;
  billingInterval: BillingInterval;
  currency: BillingCurrency;
  unitAmountMinor: number;
  currentPeriodStart: string;
  currentPeriodEnd: string | null;
  paidThrough: string | null;
  cancellationEffectiveAt: string | null;
  scheduledDowngradePlanSlug?: PlanSlug | null;
  updatedAt: string;
}

export interface CreditGrantRecord {
  id: string;
  workspaceId: string;
  creditType: CreditType;
  sourceType:
    | "free_monthly"
    | "paid_subscription"
    | "topup_purchase"
    | "coupon"
    | "referral_reward"
    | "admin_adjustment"
    | "refund_reversal"
    | "promotional";
  sourceReference: string;
  grantedAmount: number;
  remainingAmount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface CreditLedgerEntry {
  id: string;
  workspaceId: string;
  creditType: CreditType;
  grantId?: string;
  transactionType: CreditLedgerTxType;
  /** Signed integer change (+ for grants/releases, - for reservations/expirations/reversals). */
  quantity: number;
  operationId: string;
  sourceReference: string;
  actorUserId?: string;
  createdAt: string;
}

export interface CreditReservationRecord {
  id: string;
  workspaceId: string;
  creditType: CreditType;
  operationId: string;
  reservedAmount: number;
  settledAmount: number;
  status: "reserved" | "settled" | "released" | "expired";
  expiresAt: string;
  createdAt: string;
}

export interface CouponDefinition {
  code: string;
  campaignName: string;
  discountType: "percent" | "fixed_minor" | "bonus_credits";
  value: number;
  eligiblePlans?: PlanSlug[];
  eligibleCurrency?: BillingCurrency;
  eligibleInterval?: BillingInterval;
  minAmountMinor?: number;
  maxDiscountMinor?: number;
  maxRedemptions?: number;
  redemptionCount: number;
  startsAt: string;
  expiresAt: string | null;
  active: boolean;
}

export interface CheckoutSessionRecord {
  id: string;
  workspaceId: string;
  operationId: string;
  checkoutType: "subscription" | "credit_topup";
  provider: PaymentProviderId;
  environment: BillingEnvironment;
  planSlug?: PlanSlug;
  packageId?: string;
  billingInterval: BillingInterval;
  currency: BillingCurrency;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  couponCode?: string;
  status: "pending" | "completed" | "failed" | "expired" | "cancelled";
  providerSessionReference?: string;
  expiresAt: string;
  createdAt: string;
}

export interface BillingPaymentRecord {
  id: string;
  workspaceId: string;
  checkoutSessionId?: string;
  subscriptionId?: string;
  provider: PaymentProviderId;
  providerPaymentId: string;
  environment: BillingEnvironment;
  amountMinor: number;
  refundedMinor: number;
  currency: BillingCurrency;
  status: "pending" | "captured" | "failed" | "refunded" | "partially_refunded" | "disputed";
  capturedAt?: string;
  createdAt: string;
}

export interface BillingInvoiceRecord {
  id: string;
  workspaceId: string;
  invoiceNumber: string;
  provider: PaymentProviderId | "internal";
  providerInvoiceId?: string;
  documentKind: "payment_receipt" | "subscription_invoice" | "credit_note";
  description: string;
  currency: BillingCurrency;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  status: "open" | "paid" | "void" | "refunded";
  issuedAt: string;
}

export interface BillingRefundRecord {
  id: string;
  paymentId: string;
  workspaceId: string;
  operationId: string;
  providerRefundId?: string;
  amountMinor: number;
  currency: BillingCurrency;
  reason: string;
  status: "requested" | "approved" | "processing" | "succeeded" | "failed" | "cancelled";
  requestedBy: string;
  createdAt: string;
  completedAt?: string;
}

export interface ReferralRecord {
  id: string;
  referringUserId: string;
  referredUserId: string;
  referralCode: string;
  status: "signed_up" | "qualified" | "rewarded" | "reversed";
  rewardCreditsGranted: number;
  qualifiedAt?: string;
  rewardedAt?: string;
}

export interface BillingAuditLogEntry {
  id: string;
  actorUserId: string;
  workspaceId?: string;
  action: string;
  entityType: string;
  entityId: string;
  sanitizedMetadata: Record<string, unknown>;
  createdAt: string;
}

export interface RevenueMetricsByCurrency {
  currency: BillingCurrency;
  mrrMinor: number;
  arrMinor: number;
  grossCollectedMinor: number;
  oneTimeTopupMinor: number;
  refundedMinor: number;
  netCollectionsMinor: number;
  activePaidSubscriptions: number;
}
