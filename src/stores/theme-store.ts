import { create } from "zustand";

export type ThemeChoice = "dark" | "light" | "system";
const KEY = "lostgit-theme";

function apply(choice: ThemeChoice): void {
  const dark =
    choice === "dark" ||
    (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

interface ThemeState {
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
  hydrate: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: "dark",
  setTheme: (theme) => {
    localStorage.setItem(KEY, theme);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (!reduced && typeof doc.startViewTransition === "function") {
      doc.startViewTransition(() => {
        apply(theme);
      });
    } else {
      document.documentElement.classList.add("theme-transition");
      apply(theme);
      setTimeout(() => {
        document.documentElement.classList.remove("theme-transition");
      }, 260);
    }
    set({ theme });
  },
  hydrate: () => {
    const saved = localStorage.getItem(KEY);
    const theme: ThemeChoice = saved === "light" || saved === "system" ? saved : "dark";
    set({ theme });
    apply(theme);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => apply(get().theme));
  },
}));

/** Runs before paint so the saved theme never flashes. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");var d=t==="light"?false:t==="system"?matchMedia("(prefers-color-scheme: dark)").matches:true;document.documentElement.classList.toggle("dark",d)}catch(e){}`;
