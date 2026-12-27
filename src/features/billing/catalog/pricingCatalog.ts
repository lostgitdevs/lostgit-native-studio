import type {
  BillingCurrency,
  BillingInterval,
  CreditType,
  PlanSlug,
  SubscriptionPlanDefinition,
} from "@/features/billing/types";

export interface CreditPackageDefinition {
  id: string;
  name: string;
  description: string;
  creditType: Exclude<CreditType, "promotional">;
  quantity: number;
  validityDays: number;
  pricing: Record<BillingCurrency, number>;
  active: boolean;
}

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlanDefinition[] = [
  {
    id: "plan_free_v1",
    slug: "free",
    name: "Free",
    description: "Explore visual mobile development, limited AI generation, and debug Android exports.",
    displayOrder: 1,
    version: 1,
    status: "active",
    visibility: "public",
    pricing: {
      INR: { monthMinor: 0, yearMinor: 0 },
      USD: { monthMinor: 0, yearMinor: 0 },
    },
    entitlements: {
      "projects.max_active": 2,
      "storage.max_bytes": 100 * 1024 * 1024,
      "team.max_members": 1,
      "ai.enabled": true,
      "ai.monthly_credits": 30,
      "ai.advanced_models": false,
      "ai.vision_enabled": true,
      "ai.sketch_enabled": true,
      "ai.max_concurrency": 1,
      "exports.android_source": false,
      "exports.ios_source": false,
      "exports.custom_code": false,
      "builds.android_debug": true,
      "builds.android_release": false,
      "builds.android_bundle": false,
      "builds.ios_simulator": false,
      "builds.ios_release": false,
      "builds.monthly_android_allowance": 2,
      "builds.monthly_ios_allowance": 0,
      "builds.concurrent_limit": 1,
      "builds.priority": false,
      "builds.artifact_retention_days": 3,
      "integrations.supabase": true,
      "integrations.firebase": false,
      "integrations.rest": true,
      "integrations.graphql": false,
      "branding.remove_watermark": false,
      "branding.custom_branding": false,
      "collaboration.enabled": false,
      "collaboration.max_editors": 1,
      "collaboration.version_history_days": 7,
    },
    supportedProviders: ["razorpay", "stripe", "test-fixture"],
  },
  {
    id: "plan_starter_v1",
    slug: "starter",
    name: "Starter",
    description: "For solo mobile developers shipping native Android apps with full AI assistance.",
    displayOrder: 2,
    version: 1,
    status: "active",
    visibility: "public",
    pricing: {
      INR: { monthMinor: 49900, yearMinor: 499000 },
      USD: { monthMinor: 900, yearMinor: 9000 },
    },
    entitlements: {
      "projects.max_active": 10,
      "storage.max_bytes": 1024 * 1024 * 1024,
      "team.max_members": 1,
      "ai.enabled": true,
      "ai.monthly_credits": 300,
      "ai.advanced_models": true,
      "ai.vision_enabled": true,
      "ai.sketch_enabled": true,
      "ai.max_concurrency": 2,
      "exports.android_source": true,
      "exports.ios_source": false,
      "exports.custom_code": true,
      "builds.android_debug": true,
      "builds.android_release": true,
      "builds.android_bundle": true,
      "builds.ios_simulator": false,
      "builds.ios_release": false,
      "builds.monthly_android_allowance": 15,
      "builds.monthly_ios_allowance": 0,
      "builds.concurrent_limit": 2,
      "builds.priority": false,
      "builds.artifact_retention_days": 7,
      "integrations.supabase": true,
      "integrations.firebase": true,
      "integrations.rest": true,
      "integrations.graphql": true,
      "branding.remove_watermark": true,
      "branding.custom_branding": false,
      "collaboration.enabled": false,
      "collaboration.max_editors": 1,
      "collaboration.version_history_days": 30,
    },
    supportedProviders: ["razorpay", "stripe", "test-fixture"],
  },
  {
    id: "plan_pro_v1",
    slug: "pro",
    name: "Pro",
    description: "Dual-platform Android + iOS generation, priority cloud builds, and 5 team seats.",
    recommended: true,
    displayOrder: 3,
    version: 1,
    status: "active",
    visibility: "public",
    pricing: {
      INR: { monthMinor: 149900, yearMinor: 1499000 },
      USD: { monthMinor: 2500, yearMinor: 25000 },
    },
    entitlements: {
      "projects.max_active": 50,
      "storage.max_bytes": 5 * 1024 * 1024 * 1024,
      "team.max_members": 5,
      "ai.enabled": true,
      "ai.monthly_credits": 1500,
      "ai.advanced_models": true,
      "ai.vision_enabled": true,
      "ai.sketch_enabled": true,
      "ai.max_concurrency": 3,
      "exports.android_source": true,
      "exports.ios_source": true,
      "exports.custom_code": true,
      "builds.android_debug": true,
      "builds.android_release": true,
      "builds.android_bundle": true,
      "builds.ios_simulator": true,
      "builds.ios_release": true,
      "builds.monthly_android_allowance": 50,
      "builds.monthly_ios_allowance": 5,
      "builds.concurrent_limit": 3,
      "builds.priority": true,
      "builds.artifact_retention_days": 14,
      "integrations.supabase": true,
      "integrations.firebase": true,
      "integrations.rest": true,
      "integrations.graphql": true,
      "branding.remove_watermark": true,
      "branding.custom_branding": false,
      "collaboration.enabled": true,
      "collaboration.max_editors": 5,
      "collaboration.version_history_days": 90,
    },
    supportedProviders: ["razorpay", "stripe", "test-fixture"],
  },
  {
    id: "plan_business_v1",
    slug: "business",
    name: "Business",
    description: "Agencies & product teams needing high build throughput, custom branding, and 20 members.",
    displayOrder: 4,
    version: 1,
    status: "active",
    visibility: "public",
    pricing: {
      INR: { monthMinor: 499900, yearMinor: 4999000 },
      USD: { monthMinor: 7900, yearMinor: 79000 },
    },
    entitlements: {
      "projects.max_active": 200,
      "storage.max_bytes": 25 * 1024 * 1024 * 1024,
      "team.max_members": 20,
      "ai.enabled": true,
      "ai.monthly_credits": 5000,
      "ai.advanced_models": true,
      "ai.vision_enabled": true,
      "ai.sketch_enabled": true,
      "ai.max_concurrency": 6,
      "exports.android_source": true,
      "exports.ios_source": true,
      "exports.custom_code": true,
      "builds.android_debug": true,
      "builds.android_release": true,
      "builds.android_bundle": true,
      "builds.ios_simulator": true,
      "builds.ios_release": true,
      "builds.monthly_android_allowance": 150,
      "builds.monthly_ios_allowance": 20,
      "builds.concurrent_limit": 5,
      "builds.priority": true,
      "builds.artifact_retention_days": 30,
      "integrations.supabase": true,
      "integrations.firebase": true,
      "integrations.rest": true,
      "integrations.graphql": true,
      "branding.remove_watermark": true,
      "branding.custom_branding": true,
      "collaboration.enabled": true,
      "collaboration.max_editors": 20,
      "collaboration.version_history_days": 365,
    },
    supportedProviders: ["razorpay", "stripe", "test-fixture"],
  },
  {
    id: "plan_enterprise_v1",
    slug: "enterprise",
    name: "Enterprise",
    description: "Custom dedicated runners, SLAs, custom seat limits, and security compliance.",
    displayOrder: 5,
    version: 1,
    status: "active",
    visibility: "public",
    pricing: {
      INR: { monthMinor: 0, yearMinor: 0 },
      USD: { monthMinor: 0, yearMinor: 0 },
    },
    entitlements: {
      "projects.max_active": 1000,
      "storage.max_bytes": 250 * 1024 * 1024 * 1024,
      "team.max_members": 200,
      "ai.enabled": true,
      "ai.monthly_credits": 25000,
      "ai.advanced_models": true,
      "ai.vision_enabled": true,
      "ai.sketch_enabled": true,
      "ai.max_concurrency": 20,
      "exports.android_source": true,
      "exports.ios_source": true,
      "exports.custom_code": true,
      "builds.android_debug": true,
      "builds.android_release": true,
      "builds.android_bundle": true,
      "builds.ios_simulator": true,
      "builds.ios_release": true,
      "builds.monthly_android_allowance": 1000,
      "builds.monthly_ios_allowance": 250,
      "builds.concurrent_limit": 15,
      "builds.priority": true,
      "builds.artifact_retention_days": 90,
      "integrations.supabase": true,
      "integrations.firebase": true,
      "integrations.rest": true,
      "integrations.graphql": true,
      "branding.remove_watermark": true,
      "branding.custom_branding": true,
      "collaboration.enabled": true,
      "collaboration.max_editors": 200,
      "collaboration.version_history_days": 730,
    },
    supportedProviders: ["stripe", "razorpay"],
  },
];

export const DEFAULT_CREDIT_PACKAGES: CreditPackageDefinition[] = [
  {
    id: "pkg_ai_mini",
    name: "AI Mini Pack",
    description: "100 metered AI generation credits valid for 180 days",
    creditType: "ai",
    quantity: 100,
    validityDays: 180,
    pricing: { INR: 19900, USD: 300 },
    active: true,
  },
  {
    id: "pkg_ai_standard",
    name: "AI Standard Pack",
    description: "500 metered AI generation credits valid for 365 days",
    creditType: "ai",
    quantity: 500,
    validityDays: 365,
    pricing: { INR: 79900, USD: 1200 },
    active: true,
  },
  {
    id: "pkg_ai_extended",
    name: "AI Extended Pack",
    description: "2,000 metered AI generation credits valid for 365 days",
    creditType: "ai",
    quantity: 2000,
    validityDays: 365,
    pricing: { INR: 249900, USD: 3900 },
    active: true,
  },
  {
    id: "pkg_android_10",
    name: "Android Build Pack (10)",
    description: "10 isolated cloud Android APK / AAB compilation credits",
    creditType: "android_build",
    quantity: 10,
    validityDays: 365,
    pricing: { INR: 39900, USD: 600 },
    active: true,
  },
  {
    id: "pkg_ios_5",
    name: "iOS Build Pack (5)",
    description: "5 managed macOS Xcode simulator / archive / IPA builds",
    creditType: "ios_build",
    quantity: 5,
    validityDays: 365,
    pricing: { INR: 69900, USD: 1100 },
    active: true,
  },
];

export function formatMinorCurrency(amountMinor: number, currency: BillingCurrency): string {
  const safeMinor = Math.trunc(amountMinor);
  const whole = safeMinor / 100;
  if (currency === "INR") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: safeMinor % 100 === 0 ? 0 : 2,
    }).format(whole);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: safeMinor % 100 === 0 ? 0 : 2,
  }).format(whole);
}

export function resolvePlanPriceMinor(
  plan: SubscriptionPlanDefinition,
  currency: BillingCurrency,
  interval: BillingInterval,
): number {
  const regional = plan.pricing[currency];
  if (interval === "year") return regional.yearMinor;
  return regional.monthMinor;
}

export function computeAnnualSavingsPercent(
  plan: SubscriptionPlanDefinition,
  currency: BillingCurrency,
): number {
  const monthly12 = plan.pricing[currency].monthMinor * 12;
  const yearly = plan.pricing[currency].yearMinor;
  if (monthly12 <= 0 || yearly <= 0 || yearly >= monthly12) return 0;
  return Math.round(((monthly12 - yearly) * 100) / monthly12);
}

export function calculateIntegerDiscount(
  subtotalMinor: number,
  discountType: "percent" | "fixed_minor" | "bonus_credits",
  value: number,
  maxDiscountMinor?: number,
): number {
  if (subtotalMinor <= 0 || discountType === "bonus_credits") return 0;
  let discount =
    discountType === "percent"
      ? Math.floor((subtotalMinor * Math.min(100, Math.max(0, Math.trunc(value)))) / 100)
      : Math.trunc(value);
  if (maxDiscountMinor !== undefined && maxDiscountMinor > 0) {
    discount = Math.min(discount, Math.trunc(maxDiscountMinor));
  }
  return Math.min(subtotalMinor, Math.max(0, discount));
}

export function getPlanBySlug(plans: SubscriptionPlanDefinition[], slug: PlanSlug): SubscriptionPlanDefinition {
  return plans.find((p) => p.slug === slug) ?? plans[0]!;
}
