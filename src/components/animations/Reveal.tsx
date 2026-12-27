"use client";

import { useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { ensureGsapPlugins, gsap, useGSAP } from "@/lib/animations/gsap";
import { MOTION_PRESETS } from "@/lib/animations/presets";
import { cn } from "@/lib/utils";

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  x?: number;
  duration?: number;
}

export function Reveal({
  children,
  className,
  delay = 0,
  y = MOTION_PRESETS.distance.entranceY,
  x = 0,
  duration = DURATIONS.section,
}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      ensureGsapPlugins();
      gsap.from(ref.current, {
        y,
        x,
        opacity: 0,
        duration,
        delay,
        ease: EASINGS.out,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ref.current,
          start: MOTION_PRESETS.scroll.triggerStart,
          once: true,
        },
      });
    },
    { scope: ref, dependencies: [reduced, delay, y, x, duration] },
  );

  return (
    <div ref={ref} data-reveal className={cn(className)}>
      {children}
    </div>
  );
}
