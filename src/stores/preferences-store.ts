import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeZustandStorage } from "@/lib/storage/safeStorage";

export type MotionPreference = "system" | "full" | "reduced";

interface PreferencesState {
  sidebarCollapsed: boolean;
  projectView: "grid" | "list";
  commandOpen: boolean;
  createOpen: boolean;
  createPrompt: string;
  favoriteTemplates: string[];
  motionPreference: MotionPreference;
  introSeen: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  setProjectView: (v: "grid" | "list") => void;
  setCommandOpen: (v: boolean) => void;
  openCreate: (prompt?: string) => void;
  closeCreate: () => void;
  toggleTemplateFavorite: (slug: string) => void;
  setMotionPreference: (pref: MotionPreference) => void;
  markIntroSeen: () => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      projectView: "grid",
      commandOpen: false,
      createOpen: false,
      createPrompt: "",
      favoriteTemplates: [],
      motionPreference: "system",
      introSeen: false,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setProjectView: (projectView) => set({ projectView }),
      setCommandOpen: (commandOpen) => set({ commandOpen }),
      openCreate: (prompt = "") => set({ createOpen: true, createPrompt: prompt }),
      closeCreate: () => set({ createOpen: false, createPrompt: "" }),
      toggleTemplateFavorite: (slug) =>
        set((s) => ({
          favoriteTemplates: s.favoriteTemplates.includes(slug)
            ? s.favoriteTemplates.filter((x) => x !== slug)
            : [...s.favoriteTemplates, slug],
        })),
      setMotionPreference: (motionPreference) => set({ motionPreference }),
      markIntroSeen: () => set({ introSeen: true }),
    }),
    {
      name: "lostgit-preferences",
      storage: createJSONStorage(() => safeZustandStorage),
      skipHydration: true,
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        projectView: s.projectView,
        favoriteTemplates: s.favoriteTemplates,
        motionPreference: s.motionPreference,
      }),
    },
  ),
);
