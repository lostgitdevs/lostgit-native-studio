"use client";

import type { ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

export function Marquee({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={cn("flex flex-wrap gap-3", className)}>{children}</div>;
  }

  return (
    <div className={cn("overflow-hidden relative group", className)}>
      <div className="flex gap-3 w-max animate-[lg-marquee_28s_linear_infinite] group-hover:[animation-play-state:paused]">
        <div className="flex gap-3 shrink-0">{children}</div>
        <div className="flex gap-3 shrink-0" aria-hidden="true">{children}</div>
      </div>
    </div>
  );
}
