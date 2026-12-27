"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { connectionFlowFragment, connectionFlowVertex } from "@/components/three/shaders";

export function ConnectionLines({
  visible = true,
  shadersEnabled = true,
}: {
  visible?: boolean;
  shadersEnabled?: boolean;
}) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color("#22C55E") },
      uColorB: { value: new THREE.Color("#60A5FA") },
    }),
    [],
  );

  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime!.value = state.clock.elapsedTime;
    }
  });

  if (!visible) return null;

  return (
    <group position={[0, 0, -0.08]}>
      {[-0.36, 0, 0.36].map((yOffset, i) => (
        <mesh key={i} position={[0, yOffset, 0]}>
          <planeGeometry args={[1.38, 0.012]} />
          {shadersEnabled ? (
            <shaderMaterial
              ref={i === 0 ? matRef : undefined}
              vertexShader={connectionFlowVertex}
              fragmentShader={connectionFlowFragment}
              uniforms={uniforms}
              transparent
              depthWrite={false}
            />
          ) : (
            <meshBasicMaterial color="#8B5CF6" transparent opacity={0.45} />
          )}
        </mesh>
      ))}
    </group>
  );
}
