import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { docsArticles } from "@/data/marketing";

export default function DocsIndexPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
      <div className="space-y-3">
        <div className="eyebrow">Documentation</div>
        <h1 className="headline text-4xl">LostGit Studio guides</h1>
        <p className="text-sm text-muted-foreground">
          Architecture notes for the shared JSON schema, platform overrides, workflows, and deterministic codegen.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {docsArticles.map((doc) => (
          <Link
            key={doc.slug}
            href={`/docs/${doc.slug}`}
            className="rounded-2xl border border-border bg-card p-6 hover:border-foreground/25 transition-colors space-y-3"
          >
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-[10px] font-mono">{doc.category}</Badge>
              <span className="text-xs font-mono text-muted-foreground">{doc.readTime}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <BookOpen className="h-4 w-4 text-primary shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-base">{doc.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{doc.summary}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
