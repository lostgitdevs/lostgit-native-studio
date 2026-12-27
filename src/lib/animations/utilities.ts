import type { MotionPreference } from "@/stores/preferences-store";

export function resolveReducedMotion(preference: MotionPreference, systemPrefersReduced: boolean): boolean {
  if (preference === "reduced") return true;
  if (preference === "full") return false;
  return systemPrefersReduced;
}

export function canUsePointerEffects(isTouchDevice: boolean, reducedMotion: boolean): boolean {
  return !isTouchDevice && !reducedMotion;
}
