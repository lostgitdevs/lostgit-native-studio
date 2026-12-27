"use client";

import { BackendWorkspace } from "@/components/studio/backend-workspace";

export default function StudioIntegrationsPage() {
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-6xl mx-auto w-full">
      <BackendWorkspace defaultTab="connections" />
    </div>
  );
}
