"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { gsap } from "@/lib/animations/gsap";
import { cn } from "@/lib/utils";

export function PageTransition({
  children,
  mode = "marketing",
  className,
}: {
  children: ReactNode;
  mode?: "marketing" | "dashboard" | "studio";
  className?: string;
}) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || !ref.current || mode === "studio") return;
    const tween = gsap.fromTo(
      ref.current,
      { opacity: 0.75, y: mode === "marketing" ? 10 : 4 },
      {
        opacity: 1,
        y: 0,
        duration: mode === "marketing" ? DURATIONS.page : DURATIONS.micro,
        ease: EASINGS.outSoft,
        clearProps: "transform,opacity",
      },
    );
    return () => {
      tween.kill();
    };
  }, [pathname, reduced, mode]);

  return (
    <div ref={ref} className={cn(className)}>
      {children}
    </div>
  );
}
