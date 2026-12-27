"use client";

import { useEffect, useState, type RefObject } from "react";

export interface PointerCoords {
  x: number;
  y: number;
  normX: number;
  normY: number;
  active: boolean;
}

export function usePointerPosition(ref: RefObject<HTMLElement | null>, enabled: boolean): PointerCoords {
  const [coords, setCoords] = useState<PointerCoords>({ x: 0, y: 0, normX: 0, normY: 0, active: false });

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    let rafId = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const normX = (x / rect.width - 0.5) * 2;
        const normY = (y / rect.height - 0.5) * 2;
        setCoords({ x, y, normX, normY, active: true });
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(rafId);
      setCoords((prev) => ({ ...prev, normX: 0, normY: 0, active: false }));
    };

    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [ref, enabled]);

  return coords;
}
