import type { ReactNode } from "react";
import { SceneFallback } from "./SceneFallback";

export interface DeviceSceneProps {
  scrollProgress: number;
  children: ReactNode;
}

/**
 * Phase 03 integration slot: consumes normalized scrollProgress (0..1).
 * In Phase 02 it renders SceneFallback (CSS/SVG); Phase 03 mounts React Three Fiber here.
 */
export function DeviceScene({ scrollProgress, children }: DeviceSceneProps) {
  return (
    <div data-scene="device-stage" data-progress={scrollProgress.toFixed(3)} className="relative">
      <SceneFallback scrollProgress={scrollProgress}>{children}</SceneFallback>
    </div>
  );
}
