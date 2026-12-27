"use client";

import { useMediaQuery } from "@/hooks/useMediaQuery";
import { resolveReducedMotion } from "@/lib/animations/utilities";
import { usePreferences } from "@/stores/preferences-store";

export function useReducedMotion(): boolean {
  const systemReduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const motionPreference = usePreferences((s) => s.motionPreference);
  return resolveReducedMotion(motionPreference, systemReduced);
}
