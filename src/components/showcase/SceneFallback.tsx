import type { ReactNode } from "react";

export interface SceneFallbackProps {
  children: ReactNode;
  scrollProgress?: number;
}

/** Lightweight DOM/SVG fallback used in Phase 02 and as Phase 03 WebGL fallback. */
export function SceneFallback({ children, scrollProgress = 0 }: SceneFallbackProps) {
  return (
    <div data-scene-fallback data-scroll-progress={scrollProgress.toFixed(3)}>
      {children}
    </div>
  );
}
