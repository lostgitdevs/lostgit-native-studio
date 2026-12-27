"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { particleFlowFragment, particleFlowVertex } from "@/components/three/shaders";

export function ParticleField({
  count,
  color = "#8B5CF6",
  animated = true,
}: {
  count: number;
  color?: string;
  animated?: boolean;
}) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const { geometry, uniforms } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random layout (no Math.random SSR mismatch)
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const rx = s1 - Math.floor(s1);
      const ry = s2 - Math.floor(s2);
      const rz = s3 - Math.floor(s3);

      positions[i * 3] = (rx - 0.5) * 6.5;
      positions[i * 3 + 1] = (ry - 0.5) * 3.8;
      positions[i * 3 + 2] = (rz - 0.5) * 2.4 - 0.6;
      phases[i] = rx;
    }

    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    const u = {
      uTime: { value: 0 },
      uSize: { value: 18 },
      uColor: { value: new THREE.Color(color) },
    };

    return { geometry: geom, uniforms: u };
  }, [count, color]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame((state) => {
    if (!animated || !matRef.current) return;
    matRef.current.uniforms.uTime!.value = state.clock.elapsedTime;
  });

  if (count <= 0) return null;

  return (
    <points geometry={geometry}>
      <shaderMaterial
        ref={matRef}
        vertexShader={particleFlowVertex}
        fragmentShader={particleFlowFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
