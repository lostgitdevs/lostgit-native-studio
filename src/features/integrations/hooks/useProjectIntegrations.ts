import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApplicationDataRuntime,
  createShoppingAppIntegrationsPreset,
} from "@/features/integrations/runtime/applicationDataRuntime";
import { createEmptyApplicationIntegrations } from "@/features/integrations/schemas";
import type { ApplicationIntegrations } from "@/features/integrations/types";
import { useEditorStore } from "@/stores/editor-store";

export function useProjectIntegrations() {
  const app = useEditorStore((s) => s.app);
  const replaceApp = useEditorStore((s) => s.replaceApp);

  const integrations: ApplicationIntegrations = useMemo(
    () => app?.integrations ?? createEmptyApplicationIntegrations(),
    [app?.integrations],
  );

  const runtimeRef = useRef<ApplicationDataRuntime | null>(null);
  if (!runtimeRef.current) {
    runtimeRef.current = new ApplicationDataRuntime(integrations);
  }

  const [, setTick] = useState(0);
  useEffect(() => {
    runtimeRef.current?.updateIntegrations(integrations);
    return runtimeRef.current?.subscribe(() => setTick((t) => t + 1));
  }, [integrations]);

  const updateIntegrations = useCallback(
    (updater: (prev: ApplicationIntegrations) => ApplicationIntegrations) => {
      const currentApp = useEditorStore.getState().app;
      if (!currentApp) return;
      const base = currentApp.integrations ?? createEmptyApplicationIntegrations();
      const nextIntegrations = updater(structuredClone(base));
      replaceApp({ ...currentApp, integrations: nextIntegrations });
    },
    [replaceApp],
  );

  const loadShoppingPreset = useCallback(() => {
    updateIntegrations(() => createShoppingAppIntegrationsPreset());
  }, [updateIntegrations]);

  return {
    integrations,
    runtime: runtimeRef.current,
    updateIntegrations,
    loadShoppingPreset,
  };
}
