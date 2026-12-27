"use client";

import { useState, type RefObject } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ensureGsapPlugins, gsap, useGSAP } from "@/lib/animations/gsap";
import { normalizeProgress } from "@/lib/animations/scroll";

export function useScrollAnimation(
  ref: RefObject<HTMLElement | null>,
  options?: { start?: string; end?: string; scrub?: boolean | number },
): number {
  const [progress, setProgress] = useState(0);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      ensureGsapPlugins();
      const tween = gsap.to(ref.current, {
        scrollTrigger: {
          trigger: ref.current,
          start: options?.start ?? "top bottom",
          end: options?.end ?? "bottom top",
          scrub: options?.scrub ?? true,
          onUpdate: (self) => setProgress(normalizeProgress(self.progress)),
        },
      });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    },
    { scope: ref, dependencies: [reduced, options?.start, options?.end] },
  );

  return progress;
}
