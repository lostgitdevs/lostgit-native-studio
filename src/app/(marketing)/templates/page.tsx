"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Heart, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { templateCategories, templates } from "@/data/templates";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/stores/preferences-store";

export default function TemplatesPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [tier, setTier] = useState<"all" | "free" | "premium">("all");
  const [platform, setPlatform] = useState<"all" | "android" | "ios">("all");
  const [sortBy, setSortBy] = useState<"rank" | "updated">("rank");
  const { favoriteTemplates, toggleTemplateFavorite } = usePreferences();

  const filtered = useMemo(() => {
    return templates
      .filter((t) => (category === "All" ? true : t.category === category))
      .filter((t) => (tier === "all" ? true : tier === "free" ? !t.premium : t.premium))
      .filter((t) => (platform === "all" ? true : t.platforms.includes(platform)))
      .filter((t) =>
        query.trim()
          ? `${t.name} ${t.category} ${t.description}`.toLowerCase().includes(query.toLowerCase())
          : true,
      )
      .sort((a, b) => (sortBy === "rank" ? a.rank - b.rank : b.updated.localeCompare(a.updated)));
  }, [category, tier, platform, query, sortBy]);

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-8">
      <div className="max-w-2xl space-y-3">
        <div className="eyebrow">Template Marketplace</div>
        <h1 className="headline text-4xl sm:text-5xl">Native application starters</h1>
        <p className="text-muted-foreground">
          Each starter includes multiple screens, navigation routes, sample data, and Android + iOS overrides.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "free", "premium"] as const).map((t) => (
            <Button key={t} size="sm" variant={tier === t ? "default" : "outline"} onClick={() => setTier(t)} className="capitalize text-xs">
              {t}
            </Button>
          ))}
          {(["all", "android", "ios"] as const).map((p) => (
            <Button key={p} size="sm" variant={platform === p ? "secondary" : "ghost"} onClick={() => setPlatform(p)} className="capitalize text-xs">
              {p === "ios" ? "iOS" : p}
            </Button>
          ))}
          <Button size="sm" variant="outline" className="text-xs" onClick={() => setSortBy(sortBy === "rank" ? "updated" : "rank")}>
            Sort: {sortBy === "rank" ? "Featured" : "Recent"}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", ...templateCategories].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={cn(
              "px-3 py-1 rounded-full text-xs border transition-colors",
              category === c
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          No templates matched your filters. Try clearing your search query.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((t) => {
            const fav = favoriteTemplates.includes(t.slug);
            return (
              <div key={t.slug} className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.spec.primary }} />
                      <Badge variant="outline" className="text-[10px] font-mono">{t.category}</Badge>
                      <Badge variant={t.premium ? "secondary" : "outline"} className="text-[10px]">
                        {t.premium ? "Pro" : "Free"}
                      </Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleTemplateFavorite(t.slug)}
                      aria-label={`Favorite ${t.name}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Heart className={cn("h-4 w-4", fav && "fill-primary text-primary")} />
                    </button>
                  </div>

                  <div>
                    <h2 className="font-semibold text-lg">{t.name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                  </div>

                  <div className="rounded-xl border border-border bg-subtle p-3 space-y-1.5">
                    <div className="text-[10px] font-mono text-faint uppercase">Included screens</div>
                    <div className="flex flex-wrap gap-1">
                      {t.features.map((f) => (
                        <span key={f} className="text-[11px] px-2 py-0.5 rounded bg-background border border-border">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button variant="outline" size="sm" className="flex-1" asChild>
                    <Link href={`/templates/${t.slug}`}>Inspect screens</Link>
                  </Button>
                  <Button size="sm" className="flex-1" asChild>
                    <Link href={`/studio/prj_${t.slug}/design`}>Open demo</Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
