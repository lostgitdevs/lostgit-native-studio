"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useAdaptiveQuality } from "@/hooks/three/useAdaptiveQuality";
import { useSceneVisibility } from "@/hooks/three/useSceneVisibility";
import type { QualityPreset } from "@/lib/three/qualityPresets";
import { useThemeStore } from "@/stores/theme-store";
import { ExperienceErrorBoundary } from "./ExperienceErrorBoundary";
import { ExperienceFallback } from "./ExperienceFallback";
import { RenderController } from "./RenderController";
import { SceneLighting } from "./SceneLighting";

export interface ExperienceCanvasProps {
  heightClass?: string;
  cameraPos?: [number, number, number];
  fov?: number;
  fallbackLabel?: string;
  children: (ctx: {
    preset: QualityPreset;
    dark: boolean;
    reducedMotion: boolean;
    visible: boolean;
  }) => ReactNode;
}

export function ExperienceCanvas({
  heightClass = "h-[460px] sm:h-[540px]",
  cameraPos = [0, 0.1, 4.2],
  fov = 38,
  fallbackLabel,
  children,
}: ExperienceCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const visible = useSceneVisibility(containerRef);
  const { preset, isWebGLActive, reducedMotion, reportFrameDelta } = useAdaptiveQuality();
  const theme = useThemeStore((s) => s.theme);
  const dark = theme !== "light";

  if (!isWebGLActive) {
    return <ExperienceFallback label={fallbackLabel ?? "Accessible 2D Preview"} />;
  }

  return (
    <ExperienceErrorBoundary fallback={<ExperienceFallback label={fallbackLabel} />}>
      <div
        ref={containerRef}
        className={`relative w-full ${heightClass} rounded-2xl border border-border bg-subtle/40 overflow-hidden`}
      >
        <Canvas
          shadows={preset.shadows}
          dpr={preset.dpr}
          frameloop={visible ? "always" : "never"}
          camera={{ position: cameraPos, fov, near: 0.1, far: 40 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <RenderController reportFrameDelta={reportFrameDelta} />
          <SceneLighting dark={dark} preset={preset} />
          <Suspense fallback={null}>
            {children({ preset, dark, reducedMotion, visible })}
          </Suspense>
        </Canvas>
      </div>
    </ExperienceErrorBoundary>
  );
}
