"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Coins,
  DollarSign,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMinorCurrency } from "@/features/billing/catalog/pricingCatalog";
import type {
  BillingAuditLogEntry,
  BillingPaymentRecord,
  BillingRefundRecord,
  PlatformAdminRole,
  RevenueMetricsByCurrency,
  SubscriptionPlanDefinition,
} from "@/features/billing/types";

interface AdminPayload {
  ok: boolean;
  adminRole: PlatformAdminRole;
  revenueByCurrency: RevenueMetricsByCurrency[];
  operationalCosts: {
    estimatedAiCostCents: number;
    estimatedBuildCostCents: number;
    estimatedStorageCostCents: number;
    totalEstimatedCostCents: number;
    note: string;
  };
  payments: BillingPaymentRecord[];
  refunds: BillingRefundRecord[];
  plans: SubscriptionPlanDefinition[];
  auditLogs: BillingAuditLogEntry[];
}

export function SuperAdminDashboard() {
  const [adminUserId, setAdminUserId] = useState("admin_owner_dev");
  const [data, setData] = useState<AdminPayload | null>(null);
  const [forbidden, setForbidden] = useState(false);

  // Credit Adjustment form
  const [adjWs, setAdjWs] = useState("ws_default");
  const [adjDelta, setAdjDelta] = useState("100");
  const [adjReason, setAdjReason] = useState("Support courtesy credit");

  // Plan price form
  const [editPlanSlug, setEditPlanSlug] = useState<"starter" | "pro" | "business">("pro");
  const [inrMonth, setInrMonth] = useState("149900");
  const [usdMonth, setUsdMonth] = useState("2500");

  const loadAdmin = useCallback(async () => {
    const res = await fetch(`/api/admin/billing?adminUserId=${encodeURIComponent(adminUserId)}`);
    if (res.status === 403) {
      setForbidden(true);
      setData(null);
      return;
    }
    if (res.ok) {
      const json = (await res.json()) as AdminPayload;
      setForbidden(false);
      setData(json);
    }
  }, [adminUserId]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleBootstrapDevAdmin = async () => {
    const res = await fetch("/api/admin/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dev_bootstrap_owner", adminUserId }),
    });
    if (res.ok) {
      toast.success(`Bootstrapped ${adminUserId} as PLATFORM_OWNER (Dev/Test only)`);
      await loadAdmin();
    } else {
      toast.error("Bootstrap denied in production mode.");
    }
  };

  const handleCreditAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "adjust_credits",
        adminUserId,
        workspaceId: adjWs,
        creditType: "ai",
        deltaAmount: Number(adjDelta) || 0,
        reason: adjReason,
        operationId: `adm_adj_${Date.now()}`,
      }),
    });
    if (res.ok) {
      toast.success("Auditable credit ledger entry recorded.");
      await loadAdmin();
    }
  };

  const handlePublishPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "publish_plan_price",
        adminUserId,
        planSlug: editPlanSlug,
        inrMonthMinor: Number(inrMonth),
        usdMonthMinor: Number(usdMonth),
      }),
    });
    if (res.ok) {
      toast.success(`Published new catalog version for ${editPlanSlug}; existing subscribers retain contracted pricing.`);
      await loadAdmin();
    }
  };

  const handleReconcile = async () => {
    const res = await fetch("/api/admin/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reconcile", adminUserId }),
    });
    const json = (await res.json()) as {
      ok: boolean;
      reconciliation?: { checkedPayments: number; inconsistencies: number; expiredReservationsCleaned: number };
    };
    if (json.ok && json.reconciliation) {
      toast.success(
        `Reconciled ${json.reconciliation.checkedPayments} payments (${json.reconciliation.inconsistencies} mismatches, ${json.reconciliation.expiredReservationsCleaned} expired reservations cleaned).`,
      );
      await loadAdmin();
    }
  };

  if (forbidden || !data) {
    return (
      <div className="mx-auto max-w-xl py-16 px-4 space-y-4">
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4 text-center">
          <Lock className="h-8 w-8 mx-auto text-warning" />
          <h1 className="text-lg font-semibold">Platform Administration Authorization Required</h1>
          <p className="text-xs text-muted-foreground">
            Paying customers and workspace owners cannot access LostGit Super Admin routes. Server-verified `platform_admin_memberships` authorization is required.
          </p>
          <div className="flex gap-2 justify-center items-center">
            <Input
              value={adminUserId}
              onChange={(e) => setAdminUserId(e.target.value)}
              className="h-8 w-48 text-xs font-mono"
            />
            <Button size="sm" variant="secondary" className="h-8 text-xs" onClick={handleBootstrapDevAdmin}>
              Bootstrap Dev Owner
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">LostGit Super Admin Dashboard</h1>
            <Badge className="text-[10px] font-mono">{data.adminRole}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Native-currency MRR/ARR revenue metrics, operational cost estimates, versioned plan pricing, refunds, and financial audit logs.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={handleReconcile}>
            <RefreshCw className="h-3.5 w-3.5" /> Run Reconciliation
          </Button>
        </div>
      </div>

      {/* Revenue Metrics Separated Strictly by Currency (INR vs USD) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.revenueByCurrency.map((rev) => (
          <div key={rev.currency} className="rounded-2xl border border-border bg-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono font-semibold">{rev.currency} Recurring Metrics</span>
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
            <div className="text-2xl font-semibold font-mono">
              MRR: {formatMinorCurrency(rev.mrrMinor, rev.currency)}
            </div>
            <div className="text-xs font-mono text-muted-foreground space-y-0.5">
              <div>ARR: {formatMinorCurrency(rev.arrMinor, rev.currency)}</div>
              <div>Active Paid Subs: {rev.activePaidSubscriptions}</div>
              <div>One-Time Top-Ups (excluded from MRR): {formatMinorCurrency(rev.oneTimeTopupMinor, rev.currency)}</div>
              <div>Net Collections: {formatMinorCurrency(rev.netCollectionsMinor, rev.currency)}</div>
            </div>
          </div>
        ))}

        <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-mono font-semibold">Estimated Operational Costs</span>
            <Activity className="h-4 w-4 text-warning" />
          </div>
          <div className="text-2xl font-semibold font-mono">
            {formatMinorCurrency(data.operationalCosts.totalEstimatedCostCents, "USD")}
          </div>
          <div className="text-xs font-mono text-muted-foreground space-y-0.5">
            <div>AI Inference: {formatMinorCurrency(data.operationalCosts.estimatedAiCostCents, "USD")}</div>
            <div>Cloud Builds: {formatMinorCurrency(data.operationalCosts.estimatedBuildCostCents, "USD")}</div>
            <div>Storage: {formatMinorCurrency(data.operationalCosts.estimatedStorageCostCents, "USD")}</div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="plans" className="space-y-4">
        <TabsList className="bg-surface border border-border">
          <TabsTrigger value="plans" className="text-xs gap-1.5"><Sliders className="h-3.5 w-3.5" /> Plans & Pricing</TabsTrigger>
          <TabsTrigger value="credits" className="text-xs gap-1.5"><Coins className="h-3.5 w-3.5" /> Credit Adjustments</TabsTrigger>
          <TabsTrigger value="payments" className="text-xs gap-1.5"><RotateCcw className="h-3.5 w-3.5" /> Payments & Refunds ({data.payments.length})</TabsTrigger>
          <TabsTrigger value="audit" className="text-xs gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Audit Logs ({data.auditLogs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="plans" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <form onSubmit={handlePublishPlan} className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><BarChart3 className="h-4 w-4 text-primary" /> Publish Versioned Catalog Price</h3>
            <p className="text-xs text-muted-foreground">Updates future checkouts cleanly while grandfathering existing subscribers.</p>
            <div className="space-y-1">
              <Label className="text-xs">Plan</Label>
              <select
                value={editPlanSlug}
                onChange={(e) => setEditPlanSlug(e.target.value as "starter" | "pro" | "business")}
                className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
              >
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
                <option value="business">Business</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">INR Monthly (paise)</Label>
                <Input value={inrMonth} onChange={(e) => setInrMonth(e.target.value)} className="h-8 text-xs font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">USD Monthly (cents)</Label>
                <Input value={usdMonth} onChange={(e) => setUsdMonth(e.target.value)} className="h-8 text-xs font-mono" />
              </div>
            </div>
            <Button type="submit" size="sm" className="h-8 text-xs">Publish Catalog Version</Button>
          </form>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 text-xs">
            <h3 className="text-sm font-semibold">Active Plan Catalog Versions</h3>
            {data.plans.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0 font-mono">
                <span>{p.name} (v{p.version})</span>
                <span>{formatMinorCurrency(p.pricing.INR.monthMinor, "INR")} / {formatMinorCurrency(p.pricing.USD.monthMinor, "USD")}</span>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="credits">
          <form onSubmit={handleCreditAdjust} className="rounded-2xl border border-border bg-card p-5 max-w-lg space-y-3">
            <h3 className="text-sm font-semibold">Auditable Workspace Credit Adjustment</h3>
            <p className="text-xs text-muted-foreground">Writes immutable signed ledger entries; balances are never overwritten directly.</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Workspace ID</Label>
                <Input value={adjWs} onChange={(e) => setAdjWs(e.target.value)} className="h-8 text-xs font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">AI Credit Delta (+/-)</Label>
                <Input value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} className="h-8 text-xs font-mono" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Mandatory Reason</Label>
              <Input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} className="h-8 text-xs" />
            </div>
            <Button type="submit" size="sm" className="h-8 text-xs">Record Credit Adjustment</Button>
          </form>
        </TabsContent>

        <TabsContent value="payments" className="space-y-2">
          {data.payments.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-xs text-muted-foreground">No payments captured in test mode yet.</div>
          ) : (
            data.payments.map((pay) => (
              <div key={pay.id} className="rounded-xl border border-border bg-card p-3.5 flex items-center justify-between text-xs font-mono">
                <div>
                  <div>{pay.id} · {pay.provider} ({pay.providerPaymentId})</div>
                  <div className="text-muted-foreground">Workspace: {pay.workspaceId} · Status: {pay.status}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span>{formatMinorCurrency(pay.amountMinor, pay.currency)}</span>
                  {pay.status === "captured" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={async () => {
                        const r = await fetch("/api/admin/billing", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "refund",
                            adminUserId,
                            paymentId: pay.id,
                            amountMinor: pay.amountMinor,
                            reason: "Admin test refund",
                            operationId: `rfnd_${pay.id}`,
                          }),
                        });
                        if (r.ok) {
                          toast.success("Test refund processed");
                          await loadAdmin();
                        }
                      }}
                    >
                      Refund Full
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="audit" className="space-y-1.5">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="rounded-lg border border-border bg-card px-3 py-2 text-[11px] font-mono flex items-center justify-between">
              <span>[{log.action}] {log.entityType}:{log.entityId} by {log.actorUserId}</span>
              <span className="text-muted-foreground">{log.createdAt.slice(0, 19).replace("T", " ")}</span>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
