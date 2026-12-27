import Link from "next/link";
import { Check, Lock, Server, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EnterprisePage() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-12">
      <div className="max-w-2xl space-y-4">
        <div className="eyebrow">Enterprise · LostGit Solutions</div>
        <h1 className="headline text-4xl sm:text-5xl">Native app infrastructure designed for controlled environments</h1>
        <p className="text-muted-foreground">
          Deploy LostGit Studio with isolated build runners, bring-your-own AI provider gateways, and workspace governance.
        </p>
        <div className="flex gap-3 pt-2">
          <Button asChild><Link href="/contact">Contact sales</Link></Button>
          <Button variant="outline" asChild><Link href="/security">Security architecture</Link></Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { icon: ShieldCheck, title: "SSO & Role Governance", items: ["SAML / OIDC architecture", "Owner, Admin, Editor & Viewer roles", "Workspace audit log history"] },
          { icon: Server, title: "Dedicated Build Runners", items: ["Isolated Docker Linux Android runners", "macOS Xcode signing pipelines", "Private artifact storage"] },
          { icon: Lock, title: "BYOK AI Gateway", items: ["OpenAI, Claude, Gemini & Ollama", "Server-side secret boundaries", "Zero credentials in mobile APKs/IPAs"] },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="h-10 w-10 rounded-xl border border-border bg-elevated flex items-center justify-center">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <h2 className="font-semibold text-lg">{card.title}</h2>
              <ul className="space-y-2">
                {card.items.map((it) => (
                  <li key={it} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Check className="h-3.5 w-3.5 text-success shrink-0" />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
