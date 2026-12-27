import { Badge } from "@/components/ui/badge";
import { changelogEntries } from "@/data/marketing";

export default function ChangelogPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 py-16 space-y-10">
      <div className="space-y-3">
        <div className="eyebrow">Changelog</div>
        <h1 className="headline text-4xl">Release notes</h1>
        <p className="text-sm text-muted-foreground">Track milestones across the LostGit Studio frontend and schema architecture.</p>
      </div>

      <div className="space-y-6">
        {changelogEntries.map((entry) => (
          <div key={entry.version} className="rounded-2xl border border-border bg-card p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-lg">{entry.version}</h2>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]">{entry.tag}</Badge>
                <span className="text-xs font-mono text-muted-foreground">{entry.date}</span>
              </div>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground">
              {entry.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
