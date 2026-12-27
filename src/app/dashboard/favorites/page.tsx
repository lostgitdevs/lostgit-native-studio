"use client";

import { ProjectsExplorer } from "@/components/dashboard/projects-explorer";

export default function DashboardFavoritesPage() {
  return (
    <ProjectsExplorer
      title="Favorites"
      description="Starred projects pinned for fast studio access."
      filter="favorites"
    />
  );
}
