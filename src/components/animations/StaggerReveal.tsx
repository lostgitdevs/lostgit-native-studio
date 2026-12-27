"use client";

import { useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { ensureGsapPlugins, gsap, useGSAP } from "@/lib/animations/gsap";
import { MOTION_PRESETS } from "@/lib/animations/presets";
import { cn } from "@/lib/utils";

interface StaggerRevealProps {
  children: ReactNode;
  className?: string;
  selector?: string;
  stagger?: number;
  y?: number;
}

export function StaggerReveal({
  children,
  className,
  selector = "[data-stagger-item]",
  stagger = MOTION_PRESETS.stagger.normal,
  y = MOTION_PRESETS.distance.entranceSmallY,
}: StaggerRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      ensureGsapPlugins();
      const items = ref.current.querySelectorAll(selector);
      if (items.length === 0) return;
      gsap.from(items, {
        y,
        opacity: 0,
        duration: DURATIONS.card,
        stagger,
        ease: EASINGS.out,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ref.current,
          start: MOTION_PRESETS.scroll.triggerStart,
          once: true,
        },
      });
    },
    { scope: ref, dependencies: [reduced, selector, stagger, y] },
  );

  return (
    <div ref={ref} className={cn(className)}>
      {children}
    </div>
  );
}
