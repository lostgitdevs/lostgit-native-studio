"use client";

import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { canUsePointerEffects } from "@/lib/animations/utilities";
import { usePreferences } from "@/stores/preferences-store";

export function useAnimationPreference() {
  const reducedMotion = useReducedMotion();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const isTablet = useMediaQuery("(min-width: 768px) and (max-width: 1023px)");
  const isTouch = useMediaQuery("(hover: none), (pointer: coarse)");
  const motionPreference = usePreferences((s) => s.motionPreference);
  const setMotionPreference = usePreferences((s) => s.setMotionPreference);

  return {
    reducedMotion,
    isMobile,
    isTablet,
    isDesktop: !isMobile && !isTablet,
    pointerEnabled: canUsePointerEffects(isTouch || isMobile, reducedMotion),
    motionPreference,
    setMotionPreference,
  };
}
