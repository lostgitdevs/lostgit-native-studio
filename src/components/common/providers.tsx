"use client";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CommandPalette } from "@/components/common/command-palette";
import { CreateProjectModal } from "@/components/common/create-project-modal";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { useAppReady } from "@/stores/app-ready";
import { useExperienceStore } from "@/stores/experienceStore";
import { useIntegrationsStore } from "@/stores/integrations-store";
import { usePreferences } from "@/stores/preferences-store";
import { useProjectsStore } from "@/stores/projects-store";
import { useSession } from "@/stores/session-store";
import { useThemeStore } from "@/stores/theme-store";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    useThemeStore.getState().hydrate();
    void useSession.persist.rehydrate();
    void usePreferences.persist.rehydrate();
    void useProjectsStore.persist.rehydrate();
    void useIntegrationsStore.persist.rehydrate();
    void useExperienceStore.persist.rehydrate();
    useAppReady.setState({ ready: true });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={250}>
          {children}
          <CommandPalette />
          <CreateProjectModal />
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
