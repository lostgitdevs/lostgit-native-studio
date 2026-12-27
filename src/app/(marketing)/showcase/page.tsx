import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { templates } from "@/data/templates";

export default function ShowcasePage() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-10">
      <div className="max-w-2xl space-y-3">
        <div className="eyebrow">Showcase</div>
        <h1 className="headline text-4xl sm:text-5xl">Demonstration apps built with the shared schema</h1>
        <p className="text-muted-foreground">
          Inspect how different product categories adapt to Android Material 3 and iOS SwiftUI from a single definition. (All entries below are sample demonstrations.)
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {templates.slice(0, 6).map((t) => (
          <div key={t.slug} className="rounded-2xl border border-border bg-card p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.spec.primary }} />
                <Badge variant="outline" className="text-[10px] font-mono">Sample Demo</Badge>
              </div>
              <h2 className="text-lg font-semibold">{t.name}</h2>
              <p className="text-xs text-muted-foreground">{t.description}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" asChild className="flex-1">
                <Link href={`/templates/${t.slug}`}>View screens</Link>
              </Button>
              <Button size="sm" asChild className="flex-1">
                <Link href={`/studio/prj_${t.slug}/preview`}>Live preview</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
