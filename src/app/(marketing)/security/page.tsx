import { Shield } from "lucide-react";

export default function SecurityPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 py-16 space-y-8">
      <div className="space-y-3">
        <div className="eyebrow">Security Architecture</div>
        <h1 className="headline text-4xl">Credential boundaries by design</h1>
        <p className="text-sm text-muted-foreground">
          LostGit Studio separates builder platform authentication, customer backend connectors, and AI provider keys.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            title: "No secrets in generated mobile apps",
            body: "Generated Kotlin and Swift targets only receive public/publishable client identifiers. AI keys, service-role tokens, and payment webhooks stay on server routes.",
          },
          {
            title: "Row Level Security & Security Rules",
            body: "Database tools highlight Supabase RLS policies and Firebase rules before shipping production schemas.",
          },
          {
            title: "Isolated build workers",
            body: "Cloud Android Docker and macOS Xcode runners are architected as queued background jobs isolated from Next.js web handlers.",
          },
          {
            title: "Sandbox & test-mode isolation",
            body: "Billing defaults safely to BILLING_MODE=test until live merchant credentials and legal approvals are explicitly activated, and AI defaults to deterministic fixtures without provider API keys.",
          },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-border bg-card p-6 space-y-2">
            <Shield className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-base">{card.title}</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{card.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
