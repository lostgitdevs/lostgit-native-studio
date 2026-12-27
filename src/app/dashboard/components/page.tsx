"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { componentCategories, componentDefs } from "@/config/components";

export default function DashboardComponentsPage() {
  const [query, setQuery] = useState("");
  const filtered = componentDefs.filter((c) =>
    query.trim() ? `${c.label} ${c.category}`.toLowerCase().includes(query.toLowerCase()) : true,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Component Library</h1>
          <p className="text-sm text-muted-foreground">40 native-mapped blocks available across Android and iOS.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter components..." className="pl-9 h-9" />
        </div>
      </div>

      {componentCategories.map((cat) => {
        const items = filtered.filter((c) => c.category === cat);
        if (items.length === 0) return null;
        return (
          <div key={cat} className="space-y-3">
            <div className="eyebrow">{cat} ({items.length})</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {items.map((def) => {
                const Icon = def.icon;
                return (
                  <div key={def.type} className="rounded-xl border border-border bg-card p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <Icon className="h-4 w-4 text-primary" />
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {def.w}×{def.h}
                      </Badge>
                    </div>
                    <div className="text-xs font-medium">{def.label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
