"use client";

import { useMemo, useState } from "react";
import { LayoutGrid, List, Plus, Search } from "lucide-react";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePreferences } from "@/stores/preferences-store";
import { useProjectsStore } from "@/stores/projects-store";

export function ProjectsExplorer({
  title,
  description,
  filter,
}: {
  title: string;
  description: string;
  filter: "all" | "recent" | "favorites" | "shared" | "trash";
}) {
  const { projects } = useProjectsStore();
  const { projectView, setProjectView, openCreate } = usePreferences();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"updated" | "name">("updated");

  const items = useMemo(() => {
    return projects
      .filter((p) => {
        if (filter === "trash") return p.trashed;
        if (p.trashed) return false;
        if (filter === "favorites") return p.favorite;
        if (filter === "shared") return p.shared;
        return true;
      })
      .filter((p) =>
        query.trim()
          ? `${p.name} ${p.description} ${p.packageName}`.toLowerCase().includes(query.toLowerCase())
          : true,
      )
      .sort((a, b) =>
        sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [projects, filter, query, sort]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Button onClick={() => openCreate()} className="gap-2 self-start">
          <Plus className="h-4 w-4" /> New project
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects..."
            className="pl-9 h-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="text-xs"
            onClick={() => setSort(sort === "updated" ? "name" : "updated")}
          >
            Sort: {sort === "updated" ? "Last edited" : "Name"}
          </Button>

          <div className="inline-flex rounded-lg border border-border p-0.5 bg-subtle">
            <Button
              size="icon"
              variant={projectView === "grid" ? "secondary" : "ghost"}
              className="h-7 w-7"
              onClick={() => setProjectView("grid")}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant={projectView === "list" ? "secondary" : "ghost"}
              className="h-7 w-7"
              onClick={() => setProjectView("list")}
              aria-label="List view"
            >
              <List className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center space-y-3">
          <p className="text-sm text-muted-foreground">No projects found in this view.</p>
          {filter !== "trash" && (
            <Button size="sm" variant="outline" onClick={() => openCreate()}>
              Create a project
            </Button>
          )}
        </div>
      ) : projectView === "list" ? (
        <div className="space-y-2">
          {items.map((p) => (
            <ProjectCard key={p.id} project={p} view="list" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((p) => (
            <ProjectCard key={p.id} project={p} view="grid" />
          ))}
        </div>
      )}
    </div>
  );
}
