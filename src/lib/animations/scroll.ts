"use client";

import { ScrollTrigger } from "./gsap";

/** Refreshes ScrollTrigger positions safely after dynamic layout changes. */
export function refreshScrollTriggers(): void {
  if (typeof window === "undefined") return;
  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
  });
}

/** Clamps a normalized progress value to [0, 1] for Phase 03 3D scene timelines. */
export function normalizeProgress(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
