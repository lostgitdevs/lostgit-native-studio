import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeZustandStorage } from "@/lib/storage/safeStorage";

// Demonstration session only: no password or token is ever stored.
interface SessionState {
  name: string;
  email: string;
  workspace: string;
  role: string;
  signedIn: boolean;
  signIn: (p: { name?: string; email: string }) => void;
  update: (p: Partial<Pick<SessionState, "name" | "email" | "workspace" | "role">>) => void;
  signOut: () => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      name: "Riya Kapoor",
      email: "riya@example.com",
      workspace: "Northwind Labs",
      role: "Developer",
      signedIn: true,
      signIn: ({ name, email }) => set((s) => ({ signedIn: true, email, name: name ?? s.name })),
      update: (p) => set(p),
      signOut: () => set({ signedIn: false }),
    }),
    { name: "lostgit-session", storage: createJSONStorage(() => safeZustandStorage), skipHydration: true },
  ),
);
