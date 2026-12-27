"use client";

import { useRef, type ReactNode } from "react";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { gsap } from "@/lib/animations/gsap";
import { MOTION_PRESETS } from "@/lib/animations/presets";
import { cn } from "@/lib/utils";

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

export function TiltCard({ children, className, maxTilt = MOTION_PRESETS.hover.tiltDeg }: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { pointerEnabled } = useAnimationPreference();

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerEnabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -maxTilt;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * maxTilt;
    gsap.to(ref.current, {
      rotateX: rx,
      rotateY: ry,
      transformPerspective: 900,
      duration: DURATIONS.button,
      ease: EASINGS.outSoft,
    });
  };

  const onLeave = () => {
    if (!ref.current) return;
    gsap.to(ref.current, { rotateX: 0, rotateY: 0, duration: DURATIONS.modal, ease: EASINGS.out });
  };

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={cn("will-change-transform", className)}>
      {children}
    </div>
  );
}
