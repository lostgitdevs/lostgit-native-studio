"use client";

import { ProjectsExplorer } from "@/components/dashboard/projects-explorer";

export default function DashboardRecentPage() {
  return (
    <ProjectsExplorer
      title="Recent"
      description="Applications ordered by your latest schema edits."
      filter="recent"
    />
  );
}
