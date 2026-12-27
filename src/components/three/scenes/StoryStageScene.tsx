"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CameraRig } from "@/components/three/core/CameraRig";
import { ExperienceCanvas } from "@/components/three/core/ExperienceCanvas";
import { AndroidDevice } from "@/components/three/devices/AndroidDevice";
import { IOSDevice } from "@/components/three/devices/IOSDevice";
import { ConnectionLines } from "@/components/three/effects/ConnectionLines";
import { HolographicGrid } from "@/components/three/effects/HolographicGrid";
import { sampleStoryCamera } from "@/lib/three/cameraPaths";
import { damp, rangeProgress } from "@/lib/three/math";
import { useExperienceStore } from "@/stores/experienceStore";

function StoryDevicesRig({
  progress,
  preset,
  animated,
}: {
  progress: number;
  preset: Parameters<typeof AndroidDevice>[0]["preset"];
  animated: boolean;
}) {
  const androidRef = useRef<THREE.Group | null>(null);
  const iosRef = useRef<THREE.Group | null>(null);

  // Explode during Scene 03 (0.25 -> 0.38)
  const explodeIn = rangeProgress(progress, 0.24, 0.31);
  const explodeOut = rangeProgress(progress, 0.33, 0.39);
  const exploded = Math.max(0, explodeIn - explodeOut);

  // Separate horizontally in Scene 05 (0.50 -> 0.64)
  const sep = 0.66 + rangeProgress(progress, 0.48, 0.64) * 0.28;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const rotAmt = progress >= 0.25 && progress <= 0.4 ? 0.38 : 0.18;
    if (androidRef.current) {
      androidRef.current.position.x = damp(androidRef.current.position.x, -sep, 7, dt);
      androidRef.current.rotation.y = damp(androidRef.current.rotation.y, rotAmt, 7, dt);
    }
    if (iosRef.current) {
      iosRef.current.position.x = damp(iosRef.current.position.x, sep, 7, dt);
      iosRef.current.rotation.y = damp(iosRef.current.rotation.y, -rotAmt, 7, dt);
    }
  });

  return (
    <>
      <ConnectionLines visible={progress >= 0.45 && progress <= 0.8} shadersEnabled={preset.shadersEnabled} />
      <group ref={androidRef} position={[-0.7, 0, 0]} rotation={[0, 0.2, 0]}>
        <AndroidDevice preset={preset} exploded={animated ? exploded : 0} />
      </group>
      <group ref={iosRef} position={[0.7, 0, 0]} rotation={[0, -0.2, 0]}>
        <IOSDevice preset={preset} exploded={animated ? exploded : 0} />
      </group>
    </>
  );
}

export default function StoryStageScene() {
  const scrollProgress = useExperienceStore((s) => s.scrollProgress);
  const cam = sampleStoryCamera(scrollProgress);

  return (
    <ExperienceCanvas
      heightClass="h-[340px] sm:h-[420px]"
      cameraPos={cam.position}
      fov={cam.fov}
      fallbackLabel="Scroll Story 2D Fallback"
    >
      {({ preset, dark, reducedMotion, visible }) => (
        <>
          <CameraRig
            targetPos={cam.position}
            lookAt={cam.target}
            parallax={reducedMotion ? 0 : 0.12}
            enabled={visible}
          />
          <HolographicGrid dark={dark} shadersEnabled={preset.shadersEnabled} animated={!reducedMotion && visible} />
          <StoryDevicesRig progress={scrollProgress} preset={preset} animated={!reducedMotion} />
        </>
      )}
    </ExperienceCanvas>
  );
}
