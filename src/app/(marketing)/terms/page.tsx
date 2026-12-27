export default function TermsPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 sm:px-6 py-16 space-y-6">
      <div className="eyebrow">Legal · LostGit Solutions</div>
      <h1 className="headline text-4xl">Terms of Service</h1>
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
        Draft Commercial Terms — Requires legal counsel &amp; regional entity review prior to live billing activation.
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3 text-sm text-muted-foreground leading-relaxed">
        <p>
          1. LostGit Native Studio provides visual UI design, AI-assisted schema proposals, deterministic Kotlin/Swift code generation,
          cloud build orchestration, and team collaboration tooling under active workspace plans.
        </p>
        <p>
          2. You retain full intellectual property rights over your application schemas, custom assets, and exported native Kotlin and Swift projects.
        </p>
        <p>
          3. While running in test or staging mode (`BILLING_MODE=test`), checkout sessions and invoice records operate strictly in sandbox mode with zero real monetary charges.
        </p>
      </div>
    </section>
  );
}
