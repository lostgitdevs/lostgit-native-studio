import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeZustandStorage } from "@/lib/storage/safeStorage";

interface IntegrationsState {
  connected: Record<string, { enabled: boolean; config: Record<string, string>; lastTested?: string }>;
  connect: (slug: string, config: Record<string, string>) => void;
  disconnect: (slug: string) => void;
  markTested: (slug: string) => void;
}

export const useIntegrationsStore = create<IntegrationsState>()(
  persist(
    (set) => ({
      connected: {
        supabase: {
          enabled: true,
          config: { projectUrl: "https://demo.supabase.co", publishableKey: "sb_publishable_demo" },
          lastTested: "2026-12-24T10:00:00Z",
        },
        github: {
          enabled: true,
          config: { repo: "lostgit-solutions/atelier-mobile", branch: "main" },
          lastTested: "2026-12-24T11:30:00Z",
        },
      },
      connect: (slug, config) =>
        set((s) => ({
          connected: {
            ...s.connected,
            [slug]: { enabled: true, config, lastTested: new Date().toISOString() },
          },
        })),
      disconnect: (slug) =>
        set((s) => {
          const next = { ...s.connected };
          delete next[slug];
          return { connected: next };
        }),
      markTested: (slug) =>
        set((s) => ({
          connected: {
            ...s.connected,
            [slug]: {
              enabled: s.connected[slug]?.enabled ?? true,
              config: s.connected[slug]?.config ?? {},
              lastTested: new Date().toISOString(),
            },
          },
        })),
    }),
    { name: "lostgit-integrations", storage: createJSONStorage(() => safeZustandStorage), skipHydration: true },
  ),
);
