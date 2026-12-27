"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { usePointerParallax } from "@/hooks/three/usePointerParallax";
import { damp } from "@/lib/three/math";

export function CameraRig({
  targetPos = [0, 0.1, 4.2],
  lookAt = [0, 0, 0],
  parallax = 0.22,
  enabled = true,
}: {
  targetPos?: [number, number, number];
  lookAt?: [number, number, number];
  parallax?: number;
  enabled?: boolean;
}) {
  const { camera } = useThree();
  const pointer = usePointerParallax();
  const lookRef = useRef({ x: lookAt[0], y: lookAt[1], z: lookAt[2] });

  useFrame((_, delta) => {
    if (!enabled) return;
    const dt = Math.min(delta, 0.05);
    const px = targetPos[0] + pointer.current.x * parallax;
    const py = targetPos[1] - pointer.current.y * (parallax * 0.6);

    camera.position.x = damp(camera.position.x, px, 5.5, dt);
    camera.position.y = damp(camera.position.y, py, 5.5, dt);
    camera.position.z = damp(camera.position.z, targetPos[2], 5.5, dt);

    lookRef.current.x = damp(lookRef.current.x, lookAt[0], 6, dt);
    lookRef.current.y = damp(lookRef.current.y, lookAt[1], 6, dt);
    lookRef.current.z = damp(lookRef.current.z, lookAt[2], 6, dt);
    camera.lookAt(lookRef.current.x, lookRef.current.y, lookRef.current.z);
  });

  return null;
}
