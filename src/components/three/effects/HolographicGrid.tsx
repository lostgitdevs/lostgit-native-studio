"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import {
  ambientGradientFragment,
  ambientGradientVertex,
  technicalGridFragment,
  technicalGridVertex,
} from "@/components/three/shaders";

export function HolographicGrid({
  dark,
  shadersEnabled,
  animated,
}: {
  dark: boolean;
  shadersEnabled: boolean;
  animated: boolean;
}) {
  const gradMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const gridMatRef = useRef<THREE.ShaderMaterial | null>(null);

  const gradUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color("#8B5CF6") },
      uSecondary: { value: new THREE.Color("#60A5FA") },
      uBase: { value: new THREE.Color(dark ? "#09090B" : "#F4F4F5") },
      uOpacity: { value: dark ? 0.42 : 0.24 },
    }),
    [dark],
  );

  const gridUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(dark ? "#8B5CF6" : "#6366F1") },
      uOpacity: { value: dark ? 0.22 : 0.14 },
    }),
    [dark],
  );

  useFrame((state) => {
    if (!animated) return;
    if (gradMatRef.current) gradMatRef.current.uniforms.uTime!.value = state.clock.elapsedTime;
    if (gridMatRef.current) gridMatRef.current.uniforms.uTime!.value = state.clock.elapsedTime;
  });

  if (!shadersEnabled) return null;

  return (
    <group position={[0, -0.98, -0.4]}>
      <mesh position={[0, 0.9, -1.6]}>
        <planeGeometry args={[9, 5.5]} />
        <shaderMaterial
          ref={gradMatRef}
          vertexShader={ambientGradientVertex}
          fragmentShader={ambientGradientFragment}
          uniforms={gradUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 6]} />
        <shaderMaterial
          ref={gridMatRef}
          vertexShader={technicalGridVertex}
          fragmentShader={technicalGridFragment}
          uniforms={gridUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
