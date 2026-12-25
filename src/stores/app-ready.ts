import { create } from "zustand";

/** True once persisted demo data has been read from the browser. */
export const useAppReady = create<{ ready: boolean }>(() => ({ ready: false }));
export const useHydrated = (): boolean => useAppReady((s) => s.ready);
