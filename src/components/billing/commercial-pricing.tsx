"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, CreditCard, Sparkles, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  computeAnnualSavingsPercent,
  DEFAULT_SUBSCRIPTION_PLANS,
  formatMinorCurrency,
  resolvePlanPriceMinor,
} from "@/features/billing/catalog/pricingCatalog";
import type { BillingCurrency, BillingInterval, PaymentProviderId, PlanSlug } from "@/features/billing/types";

export function CommercialPricingExperience() {
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [currency, setCurrency] = useState<BillingCurrency>("INR");
  const [provider, setProvider] = useState<PaymentProviderId>("razorpay");
  const [couponCode, setCouponCode] = useState("");
  const [checkoutStatus, setCheckoutStatus] = useState<string | null>(null);
  const [busyPlan, setBusyPlan] = useState<PlanSlug | null>(null);

  const handleSelectPlan = async (slug: PlanSlug) => {
    if (slug === "free") {
      toast.info("Free plan is automatically initialized on workspace creation.");
      return;
    }
    if (slug === "enterprise") {
      toast.info("Enterprise onboarding uses custom terms — reach out via Contact Sales.");
      return;
    }
    setBusyPlan(slug);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: "ws_default",
          checkoutType: "subscription",
          provider,
          currency,
          billingInterval: interval,
          planSlug: slug,
          couponCode: couponCode.trim() || undefined,
          operationId: `chk_${slug}_${Date.now()}`,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        session?: { id: string; totalMinor: number; providerSessionReference?: string };
      };
      if (!res.ok || !json.ok || !json.session) {
        toast.error(json.message ?? "Unable to create checkout session.");
        return;
      }
      setCheckoutStatus(
        `Test-mode ${provider.toUpperCase()} checkout created (${json.session.providerSessionReference}) · Payable: ${formatMinorCurrency(json.session.totalMinor, currency)}. Awaiting verified provider webhook confirmation.`,
      );
      toast.success(`Prepared ${slug.toUpperCase()} test checkout (${json.session.id})`);
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-10">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={interval === "month" ? "default" : "outline"}
            onClick={() => setInterval("month")}
            className="h-8 text-xs"
          >
            Monthly Billing
          </Button>
          <Button
            size="sm"
            variant={interval === "year" ? "default" : "outline"}
            onClick={() => setInterval("year")}
            className="h-8 text-xs gap-1.5"
          >
            Annual Billing
            <Badge variant="secondary" className="text-[10px]">Save up to 17%</Badge>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
            {(["INR", "USD"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCurrency(c);
                  setProvider(c === "INR" ? "razorpay" : "stripe");
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-mono ${
                  currency === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {c === "INR" ? "INR (₹)" : "USD ($)"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Coupon (e.g. LAUNCH20)"
              className="h-8 w-40 text-xs font-mono"
            />
          </div>

          <Badge variant="outline" className="font-mono text-[10px]">
            Gateway: {provider.toUpperCase()} (Test Mode)
          </Badge>
        </div>
      </div>

      {checkoutStatus && (
        <div className="rounded-xl border border-primary/40 bg-primary/10 p-4 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-primary shrink-0" />
            <span>{checkoutStatus}</span>
          </div>
          <Button asChild size="sm" variant="secondary" className="h-7 text-xs">
            <Link href="/settings/subscription">Manage in Billing Dashboard</Link>
          </Button>
        </div>
      )}

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {DEFAULT_SUBSCRIPTION_PLANS.map((plan) => {
          const minor = resolvePlanPriceMinor(plan, currency, interval);
          const savings = computeAnnualSavingsPercent(plan, currency);
          const isEnterprise = plan.slug === "enterprise";
          const displayPrice = isEnterprise ? "Custom" : formatMinorCurrency(minor, currency);
          return (
            <div
              key={plan.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 ${
                plan.recommended ? "border-primary bg-primary/[0.04] shadow-sm" : "border-border bg-card"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-base">{plan.name}</span>
                  {plan.recommended && (
                    <Badge className="text-[10px] gap-1"><Sparkles className="h-2.5 w-2.5" /> Recommended</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground min-h-[40px]">{plan.description}</p>
                <div className="pt-1">
                  <div className="text-2xl font-semibold tracking-tight font-mono">
                    {displayPrice}
                    {!isEnterprise && (
                      <span className="text-xs font-sans font-normal text-muted-foreground">
                        /{interval === "year" ? "yr" : "mo"}
                      </span>
                    )}
                  </div>
                  {interval === "year" && savings > 0 && (
                    <div className="text-[11px] text-success font-mono">Saves {savings}% annually</div>
                  )}
                </div>

                <ul className="space-y-1.5 pt-2 border-t border-border text-xs">
                  <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary shrink-0" /> {plan.entitlements["projects.max_active"]} projects</li>
                  <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary shrink-0" /> {plan.entitlements["ai.monthly_credits"]} AI credits/mo</li>
                  <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary shrink-0" /> {plan.entitlements["builds.monthly_android_allowance"]} Android builds/mo</li>
                  <li className="flex items-center gap-2">
                    {plan.entitlements["builds.monthly_ios_allowance"] > 0 ? <Check className="h-3.5 w-3.5 text-primary shrink-0" /> : <X className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                    {plan.entitlements["builds.monthly_ios_allowance"]} iOS builds/mo
                  </li>
                  <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary shrink-0" /> {Math.round(plan.entitlements["storage.max_bytes"] / (1024 * 1024 * 1024)) >= 1 ? `${Math.round(plan.entitlements["storage.max_bytes"] / (1024 * 1024 * 1024))} GB` : "100 MB"} storage</li>
                  <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary shrink-0" /> {plan.entitlements["team.max_members"]} team member(s)</li>
                </ul>
              </div>

              <Button
                size="sm"
                variant={plan.recommended ? "default" : "outline"}
                className="w-full h-8 text-xs"
                disabled={busyPlan === plan.slug}
                onClick={() => handleSelectPlan(plan.slug)}
              >
                {plan.slug === "free"
                  ? "Get Started Free"
                  : isEnterprise
                    ? "Contact Sales"
                    : busyPlan === plan.slug
                      ? "Creating Checkout..."
                      : `Upgrade to ${plan.name}`}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Feature Matrix */}
      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-surface text-muted-foreground">
              <th className="p-3.5 font-medium">Entitlement / Capability</th>
              {DEFAULT_SUBSCRIPTION_PLANS.map((p) => (
                <th key={p.id} className="p-3.5 font-semibold">{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[
              { label: "Native Source Export (Kotlin / Swift)", render: (p: (typeof DEFAULT_SUBSCRIPTION_PLANS)[number]) => (p.entitlements["exports.ios_source"] ? "Android + iOS" : p.entitlements["exports.android_source"] ? "Android" : "—") },
              { label: "Google Play AAB Generation", render: (p: (typeof DEFAULT_SUBSCRIPTION_PLANS)[number]) => (p.entitlements["builds.android_bundle"] ? "Included" : "—") },
              { label: "Signed iOS IPA Builds", render: (p: (typeof DEFAULT_SUBSCRIPTION_PLANS)[number]) => (p.entitlements["builds.ios_release"] ? "Included" : "—") },
              { label: "Priority Build Queue", render: (p: (typeof DEFAULT_SUBSCRIPTION_PLANS)[number]) => (p.entitlements["builds.priority"] ? "Yes" : "Standard") },
              { label: "Remove Studio Watermark", render: (p: (typeof DEFAULT_SUBSCRIPTION_PLANS)[number]) => (p.entitlements["branding.remove_watermark"] ? "Yes" : "—") },
              { label: "Custom Enterprise Branding", render: (p: (typeof DEFAULT_SUBSCRIPTION_PLANS)[number]) => (p.entitlements["branding.custom_branding"] ? "Yes" : "—") },
            ].map((row) => (
              <tr key={row.label}>
                <td className="p-3.5 text-muted-foreground">{row.label}</td>
                {DEFAULT_SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="p-3.5 font-mono">{row.render(p)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
