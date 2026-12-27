import Link from "next/link";
import { ArrowRight, Code2, Layers, Rocket, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

const solutions = [
  {
    title: "Founders & Startups",
    desc: "Go from prompt or sketch to dual-platform Android and iOS prototypes in days without maintaining two mobile teams.",
    icon: Rocket,
    href: "/templates",
  },
  {
    title: "Product Designers",
    desc: "Own Material Design 3 and Apple HIG overrides directly inside the visual inspector instead of writing redline docs.",
    icon: Layers,
    href: "/studio/prj_atelier/design",
  },
  {
    title: "Mobile Engineers",
    desc: "Inspect deterministic Jetpack Compose and SwiftUI outputs, customize shared JSON schemas, and sync cleanly with GitHub.",
    icon: Code2,
    href: "/studio/prj_atelier/code",
  },
  {
    title: "Enterprise Teams",
    desc: "Enforce role-based permissions, bring-your-own AI provider gateways, and keep server credentials off client bundles.",
    icon: Shield,
    href: "/enterprise",
  },
];

export default function SolutionsPage() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-12">
      <div className="max-w-2xl space-y-3">
        <div className="eyebrow">Solutions</div>
        <h1 className="headline text-4xl sm:text-5xl">Built for every role shipping mobile apps</h1>
        <p className="text-muted-foreground">
          Whether you start from natural language, a hand-drawn sketch, or a typed JSON schema, LostGit Studio adapts to how your team ships.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {solutions.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.title} className="rounded-2xl border border-border bg-card p-6 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="h-10 w-10 rounded-xl border border-border bg-elevated flex items-center justify-center">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <h2 className="text-xl font-semibold">{s.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
              <Button variant="outline" size="sm" className="w-fit gap-2" asChild>
                <Link href={s.href}>
                  Explore <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
