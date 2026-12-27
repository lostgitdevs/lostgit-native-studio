"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Coins,
  CreditCard,
  Gift,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMinorCurrency, type CreditPackageDefinition } from "@/features/billing/catalog/pricingCatalog";
import type {
  BillingCurrency,
  BillingInvoiceRecord,
  CreditLedgerEntry,
  PlanEntitlementConfig,
  PlanSlug,
  WorkspaceSubscriptionRecord,
} from "@/features/billing/types";

interface BillingPayload {
  billingMode: string;
  subscription: WorkspaceSubscriptionRecord;
  entitlements: PlanEntitlementConfig;
  creditPackages: CreditPackageDefinition[];
  wallet: {
    ai: { available: number; reserved: number; grantedIncluded: number; grantedPurchased: number; grantedPromotional: number };
    android_build: { available: number; reserved: number };
    ios_build: { available: number; reserved: number };
    promotional: { available: number };
    ledger: CreditLedgerEntry[];
  };
  invoices: BillingInvoiceRecord[];
  referralCode: string;
}

export function CustomerBillingHub({ workspaceId = "ws_default" }: { workspaceId?: string }) {
  const [data, setData] = useState<BillingPayload | null>(null);
  const [currency, setCurrency] = useState<BillingCurrency>("INR");
  const [couponCode, setCouponCode] = useState("");
  const [busy, setBusy] = useState(false);

  const loadBilling = useCallback(async () => {
    const res = await fetch(`/api/billing/checkout?workspaceId=${encodeURIComponent(workspaceId)}`);
    if (!res.ok) return;
    const json = (await res.json()) as BillingPayload & { ok: boolean };
    if (json.ok) setData(json);
  }, [workspaceId]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const handleBuyTopup = async (pkg: CreditPackageDefinition) => {
    setBusy(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          checkoutType: "credit_topup",
          provider: currency === "INR" ? "razorpay" : "stripe",
          currency,
          billingInterval: "month",
          packageId: pkg.id,
          couponCode: couponCode.trim() || undefined,
          operationId: `topup_${pkg.id}_${Date.now()}`,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        session?: { id: string; providerSessionReference: string; totalMinor: number };
      };
      if (!res.ok || !json.ok || !json.session) {
        toast.error(json.message ?? "Unable to create credit purchase checkout.");
        return;
      }
      toast.success(`Checkout ${json.session.id} created (${formatMinorCurrency(json.session.totalMinor, currency)}) — Test Mode`);
      await loadBilling();
    } finally {
      setBusy(false);
    }
  };

  const handleSubscriptionAction = async (action: "schedule_downgrade" | "cancel", targetPlanSlug?: PlanSlug) => {
    setBusy(true);
    try {
      const res = await fetch("/api/billing/subscription", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, action, targetPlanSlug }),
      });
      if (res.ok) {
        toast.success(
          action === "cancel"
            ? "Subscription cancellation scheduled cleanly for end of billing period."
            : `Scheduled downgrade to ${targetPlanSlug}; existing projects remain intact.`,
        );
        await loadBilling();
      }
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="p-6 text-xs text-muted-foreground flex items-center gap-2">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Loading workspace subscription & credit wallet...
      </div>
    );
  }

  const { subscription, wallet, entitlements, creditPackages, invoices, referralCode } = data;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Subscription, Credits & Billing</h1>
            <Badge variant="outline" className="text-[10px] font-mono uppercase">{data.billingMode} Mode</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Workspace-scoped plan entitlements, integer credit ledger, invoices, and subscription management.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as BillingCurrency)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs font-mono"
          >
            <option value="INR">INR (₹ · Razorpay)</option>
            <option value="USD">USD ($ · Stripe)</option>
          </select>
          <Button asChild size="sm" className="h-8 text-xs gap-1">
            <Link href="/pricing">Upgrade Plan <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </Button>
        </div>
      </div>

      {/* Payment Recovery Banner if past_due */}
      {(subscription.status === "past_due" || subscription.status === "grace_period") && (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-destructive font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Renewal payment requires attention. Customer projects remain preserved during payment recovery.</span>
          </div>
          <Button asChild size="sm" variant="destructive" className="h-7 text-xs">
            <Link href="/pricing">Retry Payment / Update Method</Link>
          </Button>
        </div>
      )}

      {/* Subscription Summary */}
      <div className="rounded-2xl border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold capitalize">{subscription.planSlug} Plan</span>
            <Badge variant={subscription.status === "active" ? "default" : "outline"} className="text-[10px] font-mono">
              {subscription.status}
            </Badge>
            {subscription.scheduledDowngradePlanSlug && (
              <Badge variant="secondary" className="text-[10px]">
                Scheduled → {subscription.scheduledDowngradePlanSlug}
              </Badge>
            )}
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            Provider: {subscription.provider} · Renewal/Period End: {subscription.currentPeriodEnd?.slice(0, 10) ?? "N/A"} · Max Projects: {entitlements["projects.max_active"]} · Seats: {entitlements["team.max_members"]}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {subscription.planSlug !== "free" && (
            <>
              <Button size="sm" variant="outline" className="h-8 text-xs" disabled={busy} onClick={() => handleSubscriptionAction("schedule_downgrade", "free")}>
                Downgrade to Free
              </Button>
              <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive" disabled={busy} onClick={() => handleSubscriptionAction("cancel")}>
                Cancel at Period End
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Credit Wallet Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        {[
          { label: "AI Credits Available", val: wallet.ai.available, sub: `${wallet.ai.reserved} reserved · ${wallet.ai.grantedPurchased} top-up` },
          { label: "Android Builds Available", val: wallet.android_build.available, sub: `${wallet.android_build.reserved} reserved` },
          { label: "iOS Builds Available", val: wallet.ios_build.available, sub: `${wallet.ios_build.reserved} reserved` },
          { label: "Promotional / Referral", val: wallet.promotional.available, sub: `Referral Code: ${referralCode}` },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-border bg-card p-4 space-y-1">
            <div className="text-[11px] text-muted-foreground flex items-center justify-between">
              <span>{card.label}</span>
              <Coins className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="text-2xl font-semibold font-mono">{card.val}</div>
            <div className="text-[10px] text-muted-foreground font-mono">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Credit Top-Up Packs */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-primary" /> Additional Credit Top-Up Packages</h3>
            <p className="text-xs text-muted-foreground">Purchased credits are credited atomically only after verified provider webhook confirmation.</p>
          </div>
          <Input
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="Promo code (LAUNCH20)"
            className="h-7 w-44 text-xs font-mono"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {creditPackages.map((pkg) => (
            <div key={pkg.id} className="rounded-xl border border-border bg-surface p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="font-semibold text-xs">{pkg.name}</div>
                <div className="text-[11px] text-muted-foreground">{pkg.description}</div>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold">{formatMinorCurrency(pkg.pricing[currency], currency)}</span>
                <Button size="sm" variant="secondary" className="h-7 text-xs gap-1" disabled={busy} onClick={() => handleBuyTopup(pkg)}>
                  <CreditCard className="h-3 w-3" /> Buy Pack
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Referral & Invoices Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5"><Gift className="h-4 w-4 text-primary" /> Customer Referral Program</h3>
          <p className="text-xs text-muted-foreground">
            Share your workspace referral code. Non-withdrawable promotional credits unlock when referred customers complete a qualifying paid purchase.
          </p>
          <div className="rounded-lg border border-border bg-surface p-3 font-mono text-xs flex items-center justify-between">
            <span>{referralCode}</span>
            <Badge variant="outline" className="text-[10px]">+100 Promo Credits / Referral</Badge>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5"><Receipt className="h-4 w-4 text-primary" /> Receipts & Billing Invoices ({invoices.length})</h3>
          {invoices.length === 0 ? (
            <div className="text-xs text-muted-foreground flex items-center gap-1.5 py-3">
              <AlertTriangle className="h-3.5 w-3.5" /> No paid transactions recorded for this workspace yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto thin-scroll">
              {invoices.map((inv) => (
                <div key={inv.id} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-mono font-semibold">{inv.invoiceNumber}</div>
                    <div className="text-[11px] text-muted-foreground">{inv.description} · {inv.documentKind}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div>{formatMinorCurrency(inv.totalMinor, inv.currency)}</div>
                    <Badge variant="outline" className="text-[9px]">{inv.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Immutable Ledger History */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h3 className="text-sm font-semibold">Credit Ledger Transactions ({wallet.ledger.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2 pr-3">Delta</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono text-[11px]">
              {wallet.ledger.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 pr-3">{row.transactionType}</td>
                  <td className="py-2 pr-3">{row.creditType}</td>
                  <td className={`py-2 pr-3 font-semibold ${row.quantity >= 0 ? "text-success" : "text-warning"}`}>
                    {row.quantity >= 0 ? `+${row.quantity}` : row.quantity}
                  </td>
                  <td className="py-2 pr-3 truncate max-w-[200px]">{row.sourceReference}</td>
                  <td className="py-2 text-muted-foreground">{row.createdAt.slice(0, 19).replace("T", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
