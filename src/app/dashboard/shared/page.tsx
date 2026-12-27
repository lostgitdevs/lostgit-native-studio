"use client";

import { ProjectsExplorer } from "@/components/dashboard/projects-explorer";

export default function DashboardSharedPage() {
  return (
    <ProjectsExplorer
      title="Shared with me"
      description="Applications shared across your workspace collaborators."
      filter="shared"
    />
  );
}
