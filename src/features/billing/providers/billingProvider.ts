import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  BillingCurrency,
  BillingEnvironment,
  BillingInterval,
  PaymentProviderId,
} from "@/features/billing/types";

export interface CreateProviderCheckoutInput {
  workspaceId: string;
  operationId: string;
  amountMinor: number;
  currency: BillingCurrency;
  description: string;
  billingInterval?: BillingInterval;
  checkoutType: "subscription" | "credit_topup";
  customerEmail: string;
  customerName: string;
  successUrl: string;
  cancelUrl: string;
}

export interface ProviderCheckoutResponse {
  provider: PaymentProviderId;
  environment: BillingEnvironment;
  providerSessionId: string;
  checkoutUrl?: string;
  publicKey?: string;
  mode: "live_api" | "test_api" | "test_fixture";
  rawStatus: string;
}

export interface ProviderRefundInput {
  providerPaymentId: string;
  amountMinor: number;
  currency: BillingCurrency;
  operationId: string;
  reason: string;
}

export interface ProviderRefundResponse {
  ok: boolean;
  providerRefundId?: string;
  status: "succeeded" | "processing" | "failed";
  errorMessage?: string;
}

export interface VerifiedWebhookEnvelope {
  verified: boolean;
  provider: PaymentProviderId;
  environment: BillingEnvironment;
  providerEventId: string;
  eventType: string;
  payload: Record<string, unknown>;
  reason?: string;
}

export interface BillingProviderCapabilities {
  provider: PaymentProviderId;
  configured: boolean;
  environment: BillingEnvironment;
  supportsCurrencies: BillingCurrency[];
  supportsSubscriptions: boolean;
  supportsOneTimeOrders: boolean;
  supportsRefunds: boolean;
  supportsUpiAutoPay?: boolean;
  notes: string;
}

export interface BillingProvider {
  readonly id: PaymentProviderId;
  getCapabilities(): BillingProviderCapabilities;
  createCheckout(input: CreateProviderCheckoutInput): Promise<ProviderCheckoutResponse>;
  refundPayment(input: ProviderRefundInput): Promise<ProviderRefundResponse>;
  verifyWebhook(rawBody: string, headers: Record<string, string | undefined>): VerifiedWebhookEnvelope;
}

function safeHexOrBase64Equal(expectedHex: string, actual: string): boolean {
  try {
    const a = Buffer.from(expectedHex, "utf8");
    const b = Buffer.from(actual.trim(), "utf8");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export class RazorpayBillingProvider implements BillingProvider {
  public readonly id: PaymentProviderId = "razorpay";

  private getKeyId(): string {
    return process.env.RAZORPAY_KEY_ID ?? "";
  }
  private getKeySecret(): string {
    return process.env.RAZORPAY_KEY_SECRET ?? "";
  }
  private getWebhookSecret(): string {
    return process.env.RAZORPAY_WEBHOOK_SECRET ?? "rzp_test_webhook_secret_dev";
  }

  public getCapabilities(): BillingProviderCapabilities {
    const keyId = this.getKeyId();
    const isTest = !keyId || keyId.startsWith("rzp_test_");
    return {
      provider: "razorpay",
      configured: Boolean(keyId && this.getKeySecret()),
      environment: isTest ? "test" : "live",
      supportsCurrencies: ["INR", "USD"],
      supportsSubscriptions: true,
      supportsOneTimeOrders: true,
      supportsRefunds: true,
      supportsUpiAutoPay: true,
      notes: "Supports INR UPI/UPI AutoPay & card mandates in merchant-enabled Razorpay accounts.",
    };
  }

  public async createCheckout(input: CreateProviderCheckoutInput): Promise<ProviderCheckoutResponse> {
    const keyId = this.getKeyId();
    const keySecret = this.getKeySecret();
    if (!keyId || !keySecret || process.env.NODE_ENV === "test") {
      return {
        provider: "razorpay",
        environment: "test",
        providerSessionId: `order_rzp_test_${input.operationId.slice(0, 14)}`,
        publicKey: keyId || "rzp_test_placeholder",
        mode: "test_fixture",
        rawStatus: "created",
      };
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amountMinor,
        currency: input.currency,
        receipt: input.operationId.slice(0, 40),
        notes: {
          workspaceId: input.workspaceId,
          checkoutType: input.checkoutType,
        },
      }),
    });
    const json = (await res.json()) as { id?: string; status?: string };
    return {
      provider: "razorpay",
      environment: keyId.startsWith("rzp_live_") ? "live" : "test",
      providerSessionId: json.id ?? `order_rzp_${Date.now()}`,
      publicKey: keyId,
      mode: "test_api",
      rawStatus: json.status ?? (res.ok ? "created" : "error"),
    };
  }

  public async refundPayment(input: ProviderRefundInput): Promise<ProviderRefundResponse> {
    const keyId = this.getKeyId();
    const keySecret = this.getKeySecret();
    if (!keyId || !keySecret || process.env.NODE_ENV === "test") {
      return {
        ok: true,
        providerRefundId: `rfnd_rzp_test_${input.operationId.slice(0, 12)}`,
        status: "succeeded",
      };
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(input.providerPaymentId)}/refund`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: input.amountMinor, notes: { reason: input.reason } }),
    });
    const json = (await res.json()) as { id?: string; error?: { description?: string } };
    return res.ok && json.id
      ? { ok: true, providerRefundId: json.id, status: "processing" }
      : { ok: false, status: "failed", errorMessage: json.error?.description ?? "Razorpay refund failed." };
  }

  public verifyWebhook(rawBody: string, headers: Record<string, string | undefined>): VerifiedWebhookEnvelope {
    const sig = headers["x-razorpay-signature"] ?? headers["X-Razorpay-Signature"] ?? "";
    const eventId = headers["x-razorpay-event-id"] ?? headers["X-Razorpay-Event-Id"] ?? "";
    if (!sig) {
      return { verified: false, provider: "razorpay", environment: "test", providerEventId: eventId, eventType: "unknown", payload: {}, reason: "Missing X-Razorpay-Signature header." };
    }
    const expected = createHmac("sha256", this.getWebhookSecret()).update(rawBody).digest("hex");
    if (!safeHexOrBase64Equal(expected, sig)) {
      return { verified: false, provider: "razorpay", environment: "test", providerEventId: eventId, eventType: "unknown", payload: {}, reason: "Invalid Razorpay HMAC-SHA256 signature." };
    }
    const parsed = JSON.parse(rawBody) as { event?: string; payload?: Record<string, unknown>; id?: string };
    return {
      verified: true,
      provider: "razorpay",
      environment: "test",
      providerEventId: eventId || parsed.id || `evt_rzp_${expected.slice(0, 14)}`,
      eventType: parsed.event ?? "payment.captured",
      payload: parsed as Record<string, unknown>,
    };
  }
}

export class StripeBillingProvider implements BillingProvider {
  public readonly id: PaymentProviderId = "stripe";

  private getSecretKey(): string {
    return process.env.STRIPE_SECRET_KEY ?? "";
  }
  private getWebhookSecret(): string {
    return process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_test_secret_dev";
  }

  public getCapabilities(): BillingProviderCapabilities {
    const sk = this.getSecretKey();
    const isTest = !sk || sk.startsWith("sk_test_");
    return {
      provider: "stripe",
      configured: Boolean(sk),
      environment: isTest ? "test" : "live",
      supportsCurrencies: ["USD", "INR"],
      supportsSubscriptions: true,
      supportsOneTimeOrders: true,
      supportsRefunds: true,
      notes: "Supports Stripe Checkout, Billing Portal, and subscription lifecycle webhooks in test mode.",
    };
  }

  public async createCheckout(input: CreateProviderCheckoutInput): Promise<ProviderCheckoutResponse> {
    const sk = this.getSecretKey();
    if (!sk || process.env.NODE_ENV === "test") {
      return {
        provider: "stripe",
        environment: "test",
        providerSessionId: `cs_test_${input.operationId.slice(0, 16)}`,
        publicKey: process.env.STRIPE_PUBLISHABLE_KEY || "pk_test_placeholder",
        mode: "test_fixture",
        rawStatus: "open",
      };
    }

    const params = new URLSearchParams();
    params.set("mode", input.checkoutType === "subscription" ? "subscription" : "payment");
    params.set("success_url", input.successUrl);
    params.set("cancel_url", input.cancelUrl);
    params.set("customer_email", input.customerEmail);
    params.set("client_reference_id", input.workspaceId);
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
    params.set("line_items[0][price_data][unit_amount]", String(input.amountMinor));
    params.set("line_items[0][price_data][product_data][name]", input.description);
    if (input.checkoutType === "subscription") {
      params.set("line_items[0][price_data][recurring][interval]", input.billingInterval === "year" ? "year" : "month");
    }

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sk}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    const json = (await res.json()) as { id?: string; url?: string; status?: string };
    return {
      provider: "stripe",
      environment: sk.startsWith("sk_live_") ? "live" : "test",
      providerSessionId: json.id ?? `cs_test_${Date.now()}`,
      checkoutUrl: json.url,
      publicKey: process.env.STRIPE_PUBLISHABLE_KEY,
      mode: "test_api",
      rawStatus: json.status ?? (res.ok ? "open" : "error"),
    };
  }

  public async refundPayment(input: ProviderRefundInput): Promise<ProviderRefundResponse> {
    const sk = this.getSecretKey();
    if (!sk || process.env.NODE_ENV === "test") {
      return {
        ok: true,
        providerRefundId: `re_test_${input.operationId.slice(0, 12)}`,
        status: "succeeded",
      };
    }

    const params = new URLSearchParams();
    params.set("payment_intent", input.providerPaymentId);
    params.set("amount", String(input.amountMinor));
    const res = await fetch("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sk}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": input.operationId,
      },
      body: params.toString(),
    });
    const json = (await res.json()) as { id?: string; status?: string; error?: { message?: string } };
    return res.ok && json.id
      ? { ok: true, providerRefundId: json.id, status: json.status === "succeeded" ? "succeeded" : "processing" }
      : { ok: false, status: "failed", errorMessage: json.error?.message ?? "Stripe refund failed." };
  }

  public verifyWebhook(rawBody: string, headers: Record<string, string | undefined>): VerifiedWebhookEnvelope {
    const header = headers["stripe-signature"] ?? headers["Stripe-Signature"] ?? "";
    if (!header) {
      return { verified: false, provider: "stripe", environment: "test", providerEventId: "", eventType: "unknown", payload: {}, reason: "Missing Stripe-Signature header." };
    }

    const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=") as [string, string]));
    const timestamp = Number(parts.t);
    const v1 = parts.v1 ?? "";
    if (!Number.isFinite(timestamp) || !v1) {
      return { verified: false, provider: "stripe", environment: "test", providerEventId: "", eventType: "unknown", payload: {}, reason: "Malformed Stripe-Signature timestamp/v1 fields." };
    }
    if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
      return { verified: false, provider: "stripe", environment: "test", providerEventId: "", eventType: "unknown", payload: {}, reason: "Stripe webhook timestamp tolerance exceeded (possible replay)." };
    }

    const signedPayload = `${timestamp}.${rawBody}`;
    const expected = createHmac("sha256", this.getWebhookSecret()).update(signedPayload).digest("hex");
    if (!safeHexOrBase64Equal(expected, v1)) {
      return { verified: false, provider: "stripe", environment: "test", providerEventId: "", eventType: "unknown", payload: {}, reason: "Invalid Stripe webhook signature." };
    }

    const parsed = JSON.parse(rawBody) as { id?: string; type?: string; livemode?: boolean; data?: Record<string, unknown> };
    return {
      verified: true,
      provider: "stripe",
      environment: parsed.livemode ? "live" : "test",
      providerEventId: parsed.id ?? `evt_stripe_${expected.slice(0, 14)}`,
      eventType: parsed.type ?? "invoice.paid",
      payload: parsed as Record<string, unknown>,
    };
  }
}

export function getBillingProvider(id: PaymentProviderId): BillingProvider {
  if (id === "stripe") return new StripeBillingProvider();
  return new RazorpayBillingProvider();
}

export function signTestWebhookPayload(
  provider: "razorpay" | "stripe",
  rawBody: string,
  secretOverride?: string,
): Record<string, string> {
  if (provider === "razorpay") {
    const secret = secretOverride ?? process.env.RAZORPAY_WEBHOOK_SECRET ?? "rzp_test_webhook_secret_dev";
    const sig = createHmac("sha256", secret).update(rawBody).digest("hex");
    return { "x-razorpay-signature": sig };
  }
  const secret = secretOverride ?? process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_test_secret_dev";
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return { "stripe-signature": `t=${t},v1=${v1}` };
}
