"use client";

import { ProjectsExplorer } from "@/components/dashboard/projects-explorer";

export default function DashboardProjectsPage() {
  return (
    <ProjectsExplorer
      title="Projects"
      description="All active dual-platform applications in your workspace."
      filter="all"
    />
  );
}
