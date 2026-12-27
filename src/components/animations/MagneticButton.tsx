"use client";

import { useRef, type ReactNode } from "react";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { gsap } from "@/lib/animations/gsap";
import { MOTION_PRESETS } from "@/lib/animations/presets";
import { cn } from "@/lib/utils";

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

export function MagneticButton({
  children,
  className,
  strength = MOTION_PRESETS.hover.magneticStrength,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { pointerEnabled } = useAnimationPreference();

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerEnabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    gsap.to(ref.current, { x: dx, y: dy, duration: DURATIONS.button, ease: EASINGS.out });
  };

  const onLeave = () => {
    if (!ref.current) return;
    gsap.to(ref.current, { x: 0, y: 0, duration: DURATIONS.button * 1.4, ease: EASINGS.out });
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn("inline-block will-change-transform", className)}
    >
      {children}
    </div>
  );
}
