"use client";

import { useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ensureGsapPlugins, gsap, useGSAP } from "@/lib/animations/gsap";

export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !barRef.current) return;
      ensureGsapPlugins();
      gsap.fromTo(
        barRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
          },
        },
      );
    },
    { dependencies: [reduced] },
  );

  if (reduced) return null;

  return (
    <div aria-hidden="true" className="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none bg-transparent">
      <div ref={barRef} className="h-full w-full origin-left bg-gradient-to-r from-primary via-info to-primary scale-x-0" />
    </div>
  );
}
