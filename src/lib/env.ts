import { redactStringSecrets } from "@/features/integrations/security/redaction";

export type AppEnvironmentName = "test" | "development" | "staging" | "production";

export interface RuntimeEnvironmentReport {
  environment: AppEnvironmentName;
  domain: string;
  supabaseConfigured: boolean;
  supabaseServiceConfigured: boolean;
  aiLiveEnabled: boolean;
  configuredAiProviders: ("openai" | "anthropic" | "gemini")[];
  billingMode: "test" | "live";
  livePaymentsAllowed: boolean;
  warnings: string[];
  errors: string[];
}

export function resolveAppEnvironment(): AppEnvironmentName {
  const explicit = process.env.NEXT_PUBLIC_APP_ENV?.toLowerCase();
  if (explicit === "staging" || explicit === "production" || explicit === "test" || explicit === "development") {
    return explicit;
  }
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return "test";
  if (process.env.NODE_ENV === "production") return "production";
  return "development";
}

export function getRuntimeEnvironmentReport(): RuntimeEnvironmentReport {
  const environment = resolveAppEnvironment();
  const domain = process.env.NEXT_PUBLIC_APP_URL || "https://builder.lostgit.com";
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
  );
  const supabaseServiceConfigured = Boolean(
    supabaseConfigured && process.env.SUPABASE_SECRET_KEY?.trim(),
  );

  const configuredAiProviders: ("openai" | "anthropic" | "gemini")[] = [];
  if (process.env.OPENAI_API_KEY?.trim()) configuredAiProviders.push("openai");
  if (process.env.ANTHROPIC_API_KEY?.trim()) configuredAiProviders.push("anthropic");
  if (process.env.GEMINI_API_KEY?.trim()) configuredAiProviders.push("gemini");

  const aiLiveEnabled =
    process.env.AI_PAID_REQUESTS_ENABLED === "true" && configuredAiProviders.length > 0;

  const billingMode = process.env.BILLING_MODE === "live" ? "live" : "test";
  const livePaymentsRequested =
    billingMode === "live" || process.env.LIVE_PAYMENTS_ENABLED === "true";

  const warnings: string[] = [];
  const errors: string[] = [];

  if (!supabaseConfigured) {
    warnings.push("Supabase client keys are absent; app runs in isolated local/IndexedDB fallback mode.");
  }

  if (configuredAiProviders.length === 0 || process.env.AI_PAID_REQUESTS_ENABLED !== "true") {
    warnings.push("Live paid AI generation disabled; deterministic test-fixture provider active.");
  }

  const razorpayLiveReady = Boolean(
    process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") &&
      process.env.RAZORPAY_KEY_SECRET?.trim() &&
      process.env.RAZORPAY_WEBHOOK_SECRET?.trim(),
  );
  const stripeLiveReady = Boolean(
    process.env.STRIPE_SECRET_KEY?.startsWith("sk_live_") &&
      process.env.STRIPE_WEBHOOK_SECRET?.trim(),
  );

  let livePaymentsAllowed = false;
  if (livePaymentsRequested) {
    if (!razorpayLiveReady && !stripeLiveReady) {
      errors.push(
        "BILLING_MODE=live or LIVE_PAYMENTS_ENABLED=true set without valid live merchant credentials & webhook secrets.",
      );
    } else if (process.env.COMMERCIAL_LEGAL_APPROVED !== "true") {
      errors.push(
        "COMMERCIAL_LEGAL_APPROVED=true is required before live payments can be enabled.",
      );
    } else {
      livePaymentsAllowed = true;
    }
  } else {
    warnings.push("Billing is locked in test/sandbox mode (BILLING_MODE=test).");
  }

  if (environment === "production" && !supabaseConfigured) {
    warnings.push("Production environment is missing Supabase URL and publishable key.");
  }

  return {
    environment,
    domain,
    supabaseConfigured,
    supabaseServiceConfigured,
    aiLiveEnabled,
    configuredAiProviders,
    billingMode: livePaymentsAllowed ? "live" : "test",
    livePaymentsAllowed,
    warnings,
    errors,
  };
}

export function logStructuredEvent(params: {
  level: "info" | "warn" | "error";
  event: string;
  context?: Record<string, unknown>;
}): void {
  const safeContext: Record<string, unknown> = {};
  if (params.context) {
    for (const [k, v] of Object.entries(params.context)) {
      if (/secret|token|key|password|authorization|signature/i.test(k)) {
        safeContext[k] = "[REDACTED]";
      } else if (typeof v === "string") {
        safeContext[k] = redactStringSecrets(v);
      } else {
        safeContext[k] = v;
      }
    }
  }

  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level: params.level,
    service: "lostgit-native-studio",
    event: params.event,
    ...safeContext,
  });

  if (params.level === "error") {
    console.error(line);
  } else if (params.level === "warn") {
    console.warn(line);
  }
}
