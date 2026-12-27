"use client";

import { useRef, type ReactNode } from "react";
import { useParallax } from "@/hooks/useParallax";
import { cn } from "@/lib/utils";

interface ParallaxLayerProps {
  children: ReactNode;
  strength?: number;
  className?: string;
}

export function ParallaxLayer({ children, strength = 36, className }: ParallaxLayerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useParallax(ref, strength);

  return (
    <div ref={ref} data-parallax className={cn("will-change-transform", className)}>
      {children}
    </div>
  );
}
