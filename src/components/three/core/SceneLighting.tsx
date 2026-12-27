"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import type { QualityPreset } from "@/lib/three/qualityPresets";

export function SceneLighting({
  dark,
  preset,
}: {
  dark: boolean;
  preset: QualityPreset;
}) {
  return (
    <>
      <ambientLight intensity={dark ? 0.38 : 0.68} />
      <directionalLight
        position={[3.5, 4.5, 4]}
        intensity={dark ? 1.55 : 1.85}
        castShadow={preset.shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-3.5, 2, 2.5]} intensity={0.65} color="#8B5CF6" />
      <directionalLight position={[0, 1.5, -4]} intensity={0.9} color="#60A5FA" />

      {/* Local procedural studio reflections — zero external HDR network dependencies */}
      <Environment resolution={128} frames={1} environmentIntensity={preset.envIntensity}>
        <Lightformer intensity={2.2} position={[0, 5, 2]} scale={[8, 3, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer intensity={1.4} position={[-4, 1, 2]} scale={[3, 6, 1]} rotation={[0, Math.PI / 2, 0]} color="#8B5CF6" />
        <Lightformer intensity={1.2} position={[4, 1, 2]} scale={[3, 6, 1]} rotation={[0, -Math.PI / 2, 0]} color="#60A5FA" />
      </Environment>

      {preset.shadows && (
        <ContactShadows
          position={[0, -0.96, 0]}
          opacity={dark ? 0.45 : 0.25}
          scale={7}
          blur={2.4}
          far={2.2}
        />
      )}
    </>
  );
}
