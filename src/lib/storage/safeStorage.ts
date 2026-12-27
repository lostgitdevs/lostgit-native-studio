import type { StateStorage } from "zustand/middleware";

const memoryFallback = new Map<string, string>();

function resolveNativeLocalStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && typeof window.localStorage?.getItem === "function") {
      return window.localStorage;
    }
  } catch {
    // Blocked third-party / private mode access
  }
  return null;
}

export function safeGetStorageItem(key: string): string | null {
  const native = resolveNativeLocalStorage();
  if (native) {
    try {
      return native.getItem(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }
  return memoryFallback.get(key) ?? null;
}

export function safeSetStorageItem(key: string, value: string): void {
  const native = resolveNativeLocalStorage();
  if (native) {
    try {
      native.setItem(key, value);
      return;
    } catch {
      // Fallback to in-memory map if storage quota exceeded
    }
  }
  memoryFallback.set(key, value);
}

export function safeRemoveStorageItem(key: string): void {
  const native = resolveNativeLocalStorage();
  if (native) {
    try {
      native.removeItem(key);
      return;
    } catch {
      // Ignore storage access errors
    }
  }
  memoryFallback.delete(key);
}

export const safeZustandStorage: StateStorage = {
  getItem: safeGetStorageItem,
  setItem: safeSetStorageItem,
  removeItem: safeRemoveStorageItem,
};
