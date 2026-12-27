"use client";

import { useEffect, useRef } from "react";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";

/** Tracks normalized pointer coordinates (-1..1) in a ref without triggering React re-renders. */
export function usePointerParallax() {
  const { pointerEnabled } = useAnimationPreference();
  const coords = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!pointerEnabled) {
      coords.current.x = 0;
      coords.current.y = 0;
      return;
    }

    const onMove = (e: PointerEvent) => {
      coords.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      coords.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [pointerEnabled]);

  return coords;
}
