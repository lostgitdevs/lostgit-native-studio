import { Badge } from "@/components/ui/badge";
import { roadmapItems } from "@/data/marketing";

export default function RoadmapPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
      <div className="space-y-3">
        <div className="eyebrow">Product Roadmap</div>
        <h1 className="headline text-4xl">12-phase engineering architecture through commercial launch</h1>
        <p className="text-sm text-muted-foreground">
          Every phase builds on the typed AppSchema, Supabase PostgreSQL schema, deterministic native codegen, and isolated build runners.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {roadmapItems.map((item) => (
          <div key={item.phase} className="rounded-2xl border border-border bg-card p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-primary">{item.phase}</span>
              <Badge variant={item.status === "In progress" ? "default" : "outline"} className="text-[10px] font-mono">
                {item.status}
              </Badge>
            </div>
            <h2 className="font-semibold text-base">{item.title}</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{item.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
