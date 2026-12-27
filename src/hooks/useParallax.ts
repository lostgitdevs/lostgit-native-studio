"use client";

import type { RefObject } from "react";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";
import { ensureGsapPlugins, gsap, useGSAP } from "@/lib/animations/gsap";
import { MOTION_PRESETS } from "@/lib/animations/presets";

export function useParallax(ref: RefObject<HTMLElement | null>, strength: number = MOTION_PRESETS.distance.parallaxPx): void {
  const { reducedMotion, isMobile } = useAnimationPreference();

  useGSAP(
    () => {
      if (reducedMotion || isMobile || !ref.current) return;
      ensureGsapPlugins();
      gsap.fromTo(
        ref.current,
        { y: -strength * 0.5 },
        {
          y: strength * 0.5,
          ease: "none",
          scrollTrigger: {
            trigger: ref.current,
            start: "top bottom",
            end: "bottom top",
            scrub: MOTION_PRESETS.scroll.scrubSmooth,
          },
        },
      );
    },
    { scope: ref, dependencies: [reducedMotion, isMobile, strength] },
  );
}
