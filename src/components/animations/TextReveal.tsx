"use client";

import { useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { ensureGsapPlugins, gsap, useGSAP } from "@/lib/animations/gsap";
import { MOTION_PRESETS } from "@/lib/animations/presets";
import { cn } from "@/lib/utils";

interface TextRevealProps {
  lines: { text: string; highlight?: boolean }[];
  as?: "h1" | "h2" | "h3";
  className?: string;
  immediate?: boolean;
}

export function TextReveal({ lines, as: Tag = "h1", className, immediate = false }: TextRevealProps) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      ensureGsapPlugins();
      const innerLines = ref.current.querySelectorAll("[data-line-inner]");
      if (innerLines.length === 0) return;
      gsap.from(innerLines, {
        yPercent: 105,
        opacity: 0,
        duration: DURATIONS.hero * 0.8,
        stagger: MOTION_PRESETS.stagger.relaxed,
        ease: EASINGS.outStrong,
        clearProps: "transform,opacity",
        ...(immediate
          ? {}
          : {
              scrollTrigger: {
                trigger: ref.current,
                start: MOTION_PRESETS.scroll.triggerStart,
                once: true,
              },
            }),
      });
    },
    { scope: ref, dependencies: [reduced, immediate] },
  );

  return (
    <Tag ref={ref} className={cn(className)}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-1">
          <span
            data-line-inner
            className={cn(
              "block will-change-transform",
              line.highlight && "bg-gradient-to-r from-foreground via-primary to-info bg-clip-text text-transparent",
            )}
          >
            {line.text}
          </span>
        </span>
      ))}
    </Tag>
  );
}
