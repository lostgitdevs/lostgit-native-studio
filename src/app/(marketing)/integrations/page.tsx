"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { integrationCategories, integrations } from "@/data/integrations";
import { cn } from "@/lib/utils";

export default function IntegrationsPage() {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const items = useMemo(
    () =>
      integrations
        .filter((i) => (category === "All" ? true : i.category === category))
        .filter((i) =>
          query.trim()
            ? `${i.name} ${i.category} ${i.description}`.toLowerCase().includes(query.toLowerCase())
            : true,
        ),
    [category, query],
  );

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-8">
      <div className="max-w-2xl space-y-3">
        <div className="eyebrow">Integrations</div>
        <h1 className="headline text-4xl sm:text-5xl">Connect databases, AI providers, payments & maps</h1>
        <p className="text-muted-foreground">
          Configure customer-owned Supabase, Firebase, REST, OpenAPI, and GraphQL adapters cleanly through the trusted server API broker with SSRF and secret-redaction guards.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 19 integrations..."
          className="pl-9"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", ...integrationCategories].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={cn(
              "px-3 py-1 rounded-full text-xs border transition-colors",
              category === c ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={item.slug} className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-base">{item.name}</h2>
                <Badge variant="outline" className="text-[10px] font-mono capitalize">
                  {item.availability}
                </Badge>
              </div>
              <div className="text-[11px] font-mono text-faint">{item.category}</div>
              <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" asChild>
                <Link href={`/integrations/${item.slug}`}>Setup guide</Link>
              </Button>
              <Button size="sm" className="flex-1" asChild>
                <Link href="/dashboard/integrations">Configure</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
