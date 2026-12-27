export default function RefundPolicyPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 sm:px-6 py-16 space-y-6">
      <div className="eyebrow">Legal · LostGit Solutions</div>
      <h1 className="headline text-4xl">Cancellation &amp; Refund Policy</h1>
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
        Draft Commercial Policy — Requires legal counsel &amp; payment compliance review before enabling live billing.
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4 text-sm text-muted-foreground leading-relaxed">
        <div>
          <h2 className="text-base font-semibold text-foreground mb-1">1. Subscription Cancellations</h2>
          <p>
            Workspace owners may cancel recurring plans at any time from Billing &amp; Subscription settings.
            Scheduled cancellations retain active plan entitlements through the current billing period end date.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground mb-1">2. AI &amp; Build Credit Top-Ups</h2>
          <p>
            Prepaid AI and compilation credit top-ups are atomic ledger allocations. Unused promotional credits expire on their
            stated window; verified payment reversals via Razorpay or Stripe deduct matching unspent wallet balances.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground mb-1">3. Failed Operations &amp; Infrastructure Refunds</h2>
          <p>
            When an AI generation or cloud build fails due to platform infrastructure error, reserved wallet credits are released
            automatically without deducting quota. Authorized manual refunds are processed back to the original payment method.
          </p>
        </div>
      </div>
    </section>
  );
}
