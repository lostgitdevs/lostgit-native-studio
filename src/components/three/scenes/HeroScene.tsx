"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CameraRig } from "@/components/three/core/CameraRig";
import { ExperienceCanvas } from "@/components/three/core/ExperienceCanvas";
import { AndroidDevice } from "@/components/three/devices/AndroidDevice";
import { IOSDevice } from "@/components/three/devices/IOSDevice";
import { ConnectionLines } from "@/components/three/effects/ConnectionLines";
import { FloatingComponents } from "@/components/three/effects/FloatingComponents";
import { HolographicGrid } from "@/components/three/effects/HolographicGrid";
import { ParticleField } from "@/components/three/effects/ParticleField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { damp } from "@/lib/three/math";
import { ECOMMERCE_SCREENS, useExperienceStore } from "@/stores/experienceStore";

function HeroRigContent({
  animated,
  scrollProgress,
}: {
  animated: boolean;
  scrollProgress: number;
}) {
  const androidGroup = useRef<THREE.Group | null>(null);
  const iosGroup = useRef<THREE.Group | null>(null);
  const entranceRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    entranceRef.current = animated ? Math.min(1, entranceRef.current + dt * 1.1) : 1;
    const e = entranceRef.current;
    const floatY = animated ? Math.sin(state.clock.elapsedTime * 1.1) * 0.028 : 0;
    const spread = 0.72 + scrollProgress * 0.14;

    if (androidGroup.current) {
      androidGroup.current.position.x = damp(androidGroup.current.position.x, -spread - (1 - e) * 0.35, 7, dt);
      androidGroup.current.position.y = damp(androidGroup.current.position.y, -(1 - e) * 0.35 + floatY, 7, dt);
      androidGroup.current.rotation.y = damp(androidGroup.current.rotation.y, 0.24 - scrollProgress * 0.08, 7, dt);
    }

    if (iosGroup.current) {
      iosGroup.current.position.x = damp(iosGroup.current.position.x, spread + (1 - e) * 0.35, 7, dt);
      iosGroup.current.position.y = damp(iosGroup.current.position.y, -(1 - e) * 0.35 - floatY, 7, dt);
      iosGroup.current.rotation.y = damp(iosGroup.current.rotation.y, -0.24 + scrollProgress * 0.08, 7, dt);
    }
  });

  return null;
}

export default function HeroScene({ scrollProgress = 0 }: { scrollProgress?: number }) {
  const activeScreenIndex = useExperienceStore((s) => s.activeScreenIndex);
  const setActiveScreenIndex = useExperienceStore((s) => s.setActiveScreenIndex);
  const sharedAccent = useExperienceStore((s) => s.sharedAccent);

  return (
    <div className="relative space-y-3">
      <ExperienceCanvas
        heightClass="h-[420px] sm:h-[520px]"
        cameraPos={[0, 0.12, 4.1]}
        fov={37}
        fallbackLabel="Hero 3D Fallback"
      >
        {({ preset, dark, reducedMotion, visible }) => (
          <>
            <CameraRig
              targetPos={[0, 0.12, 4.1 - scrollProgress * 0.35]}
              lookAt={[0, 0, 0]}
              parallax={reducedMotion ? 0 : 0.2}
              enabled={visible}
            />
            <HeroRigContent animated={!reducedMotion && visible} scrollProgress={scrollProgress} />
            <HolographicGrid dark={dark} shadersEnabled={preset.shadersEnabled} animated={!reducedMotion && visible} />
            <ParticleField count={preset.particles} color={sharedAccent} animated={!reducedMotion && visible} />
            <ConnectionLines visible shadersEnabled={preset.shadersEnabled} />
            <FloatingComponents accent={sharedAccent} animated={!reducedMotion && visible} />

            <group position={[-0.74, 0, 0]} rotation={[0, 0.22, 0]}>
              <AndroidDevice preset={preset} interactiveScreen />
            </group>
            <group position={[0.74, 0, 0]} rotation={[0, -0.22, 0]}>
              <IOSDevice preset={preset} interactiveScreen />
            </group>
          </>
        )}
      </ExperienceCanvas>

      {/* Accessible HTML controls synchronized with the 3D screens */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-[10px]">
            Real-time 3D Devices
          </Badge>
          <span className="text-muted-foreground hidden sm:inline">
            Click either 3D phone screen or switch screens:
          </span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() => setActiveScreenIndex(activeScreenIndex - 1)}
          >
            Prev
          </Button>
          <span className="px-2 font-mono text-[11px] min-w-[120px] text-center">
            {activeScreenIndex + 1}/10 · {ECOMMERCE_SCREENS[activeScreenIndex]}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() => setActiveScreenIndex(activeScreenIndex + 1)}
          >
            Next screen
          </Button>
        </div>
      </div>
    </div>
  );
}
