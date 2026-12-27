"use client";

import { useEffect, useRef, useState } from "react";
import { useAnimationContext } from "@/components/animations/AnimationProvider";
import { usePointerPosition } from "@/hooks/usePointerPosition";
import { cn } from "@/lib/utils";

const particles = [
  { x: "14%", y: "22%", size: 3, delay: "0s" },
  { x: "82%", y: "18%", size: 2.5, delay: "1.4s" },
  { x: "26%", y: "68%", size: 2, delay: "0.7s" },
  { x: "74%", y: "58%", size: 3, delay: "2.1s" },
  { x: "48%", y: "14%", size: 2, delay: "1.1s" },
];

export function AnimatedGradient({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion, pointerEnabled, tabVisible } = useAnimationContext();
  const pointer = usePointerPosition(containerRef, pointerEnabled);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const animateActive = !reducedMotion && tabVisible && inView;

  return (
    <div ref={containerRef} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute inset-0 line-grid opacity-35" />

      {/* Ambient moving orbs */}
      <div
        className={cn(
          "absolute -top-28 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full blur-3xl opacity-35",
          animateActive && "animate-pulse",
        )}
        style={{
          background:
            "radial-gradient(circle, color-mix(in oklab, var(--primary) 42%, transparent) 0%, color-mix(in oklab, var(--info) 24%, transparent) 50%, transparent 75%)",
        }}
      />

      {/* Pointer illumination on desktop */}
      {pointerEnabled && pointer.active && (
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(420px circle at ${pointer.x}px ${pointer.y}px, color-mix(in oklab, var(--primary) 12%, transparent), transparent 70%)`,
          }}
        />
      )}

      {/* Restrained particles */}
      {animateActive &&
        particles.map((p, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-primary/40 pulse-soft"
            style={{
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
            }}
          />
        ))}
    </div>
  );
}
