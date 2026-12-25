import { create } from "zustand";
import { persist } from "zustand/middleware";

interface PreferencesState {
  sidebarCollapsed: boolean;
  projectView: "grid" | "list";
  commandOpen: boolean;
  createOpen: boolean;
  createPrompt: string;
  favoriteTemplates: string[];
  setSidebarCollapsed: (v: boolean) => void;
  setProjectView: (v: "grid" | "list") => void;
  setCommandOpen: (v: boolean) => void;
  openCreate: (prompt?: string) => void;
  closeCreate: () => void;
  toggleTemplateFavorite: (slug: string) => void;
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
    }),
    {
      name: "lostgit-preferences",
      skipHydration: true,
      partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, projectView: s.projectView, favoriteTemplates: s.favoriteTemplates }),
    },
  ),
);
