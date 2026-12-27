"use client";

import { useRef, type ReactNode } from "react";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";
import { usePointerPosition } from "@/hooks/usePointerPosition";
import { cn } from "@/lib/utils";

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
}

export function SpotlightCard({ children, className }: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { pointerEnabled } = useAnimationPreference();
  const pointer = usePointerPosition(ref, pointerEnabled);

  return (
    <div
      ref={ref}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card transition-colors duration-200 hover:border-foreground/20",
        className,
      )}
    >
      {pointerEnabled && pointer.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px transition-opacity duration-300"
          style={{
            background: `radial-gradient(260px circle at ${pointer.x}px ${pointer.y}px, color-mix(in oklab, var(--primary) 14%, transparent), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
