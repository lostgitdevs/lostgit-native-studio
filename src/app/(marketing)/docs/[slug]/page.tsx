import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { docsArticles } from "@/data/marketing";

export default async function DocDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = docsArticles.find((d) => d.slug === slug);

  if (!doc) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold">Document not found</h1>
        <Button asChild><Link href="/docs">Back to docs</Link></Button>
      </section>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 py-14 space-y-8">
      <Link href="/docs" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All guides
      </Link>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono">{doc.category}</Badge>
          <span className="text-xs font-mono text-muted-foreground">{doc.readTime}</span>
        </div>
        <h1 className="headline text-3xl sm:text-4xl">{doc.title}</h1>
        <p className="text-muted-foreground">{doc.summary}</p>
      </div>
      <div className="space-y-6 pt-4 border-t border-border">
        {doc.sections.map((s) => (
          <div key={s.heading} className="space-y-2">
            <h2 className="text-lg font-semibold">{s.heading}</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>
    </article>
  );
}
