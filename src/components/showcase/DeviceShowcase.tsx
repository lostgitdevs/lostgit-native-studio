import type { ReactNode } from "react";
import { DeviceScene } from "./DeviceScene";

export interface DeviceShowcaseProps {
  scrollProgress?: number;
  children: ReactNode;
  className?: string;
}

export function DeviceShowcase({ scrollProgress = 0, children, className }: DeviceShowcaseProps) {
  return (
    <div className={className}>
      <DeviceScene scrollProgress={scrollProgress}>{children}</DeviceScene>
    </div>
  );
}
