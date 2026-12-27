"use client";

import { ProjectsExplorer } from "@/components/dashboard/projects-explorer";

export default function DashboardTrashPage() {
  return (
    <ProjectsExplorer
      title="Trash"
      description="Restore deleted projects or remove them permanently from local storage."
      filter="trash"
    />
  );
}
