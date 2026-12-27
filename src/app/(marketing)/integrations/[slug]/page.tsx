import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { findIntegration } from "@/data/integrations";

export default async function IntegrationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = findIntegration(slug);

  if (!item) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold">Integration not found</h1>
        <Button asChild><Link href="/integrations">Back to integrations</Link></Button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 py-14 space-y-8">
      <Link href="/integrations" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All integrations
      </Link>

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="eyebrow mb-1">{item.category}</div>
            <h1 className="text-3xl font-semibold tracking-tight">{item.name}</h1>
          </div>
          <Badge variant="outline" className="font-mono capitalize">{item.availability}</Badge>
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>

        <div className="space-y-3">
          <div className="eyebrow">Setup steps</div>
          <ul className="space-y-2.5">
            {item.steps.map((step) => (
              <li key={step} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 pt-4 border-t border-border">
          <div className="eyebrow">Configuration fields</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {item.fields.map((f) => (
              <div key={f.key} className="rounded-xl border border-border bg-subtle p-3">
                <div className="text-xs font-medium">{f.label}</div>
                <div className="text-[11px] font-mono text-muted-foreground mt-1">{f.placeholder}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button asChild><Link href="/dashboard/integrations">Open in Dashboard</Link></Button>
          <Button variant="outline" asChild><Link href="/docs">Read documentation</Link></Button>
        </div>
      </div>
    </section>
  );
}
