"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

export function FloatingComponents({
  accent = "#8B5CF6",
  animated = true,
  visible = true,
}: {
  accent?: string;
  animated?: boolean;
  visible?: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((state) => {
    if (!animated || !groupRef.current) return;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.04;
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {/* Floating AppSchema Pill */}
      <mesh position={[0, 0.95, 0.25]}>
        <boxGeometry args={[0.56, 0.14, 0.025]} />
        <meshStandardMaterial color={accent} roughness={0.35} metalness={0.25} transparent opacity={0.9} />
      </mesh>
      {/* Floating Inspector Token Card */}
      <mesh position={[-1.28, 0.42, -0.25]} rotation={[0, 0.25, 0]}>
        <boxGeometry args={[0.38, 0.24, 0.02]} />
        <meshStandardMaterial color="#18181B" roughness={0.4} metalness={0.5} />
      </mesh>
      {/* Floating Native Code Chip */}
      <mesh position={[1.28, -0.35, -0.22]} rotation={[0, -0.25, 0]}>
        <boxGeometry args={[0.42, 0.22, 0.02]} />
        <meshStandardMaterial color="#18181B" roughness={0.4} metalness={0.5} />
      </mesh>
    </group>
  );
}
