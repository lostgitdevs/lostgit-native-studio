"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useScreenTexture } from "@/hooks/three/useScreenTexture";
import { DEVICE_DIMENSIONS } from "@/lib/three/constants";
import { createChassisGeometry, createRoundedScreenGeometry } from "@/lib/three/geometry";
import { createDeviceMaterials } from "@/lib/three/materials";
import { damp } from "@/lib/three/math";
import type { QualityPreset } from "@/lib/three/qualityPresets";
import type { Platform } from "@/types";

export interface DeviceModelProps {
  platform: Platform;
  screenIndex: number;
  mode: "dark" | "light";
  title: string;
  accent: string;
  radius: number;
  preset: QualityPreset;
  exploded?: number;
  interactiveScreen?: boolean;
  onScreenTap?: () => void;
}

export function DeviceModel({
  platform,
  screenIndex,
  mode,
  title,
  accent,
  radius,
  preset,
  exploded = 0,
  interactiveScreen = false,
  onScreenTap,
}: DeviceModelProps) {
  const dims = DEVICE_DIMENSIONS[platform];
  const isIos = platform === "ios";

  const screenRef = useRef<THREE.Mesh | null>(null);
  const glassRef = useRef<THREE.Mesh | null>(null);
  const layerARef = useRef<THREE.Mesh | null>(null);
  const layerBRef = useRef<THREE.Mesh | null>(null);

  const chassisGeo = useMemo(
    () => createChassisGeometry(dims.width, dims.height, dims.depth, dims.cornerRadius, preset.segments),
    [dims.width, dims.height, dims.depth, dims.cornerRadius, preset.segments],
  );

  const bezelGeo = useMemo(
    () =>
      createRoundedScreenGeometry(
        dims.width - dims.bezel * 0.7,
        dims.height - dims.bezel * 0.7,
        dims.cornerRadius * 0.9,
        preset.segments,
      ),
    [dims.width, dims.height, dims.bezel, dims.cornerRadius, preset.segments],
  );

  const screenGeo = useMemo(
    () =>
      createRoundedScreenGeometry(
        dims.screenWidth,
        dims.screenHeight,
        dims.screenCorner,
        preset.segments,
      ),
    [dims.screenWidth, dims.screenHeight, dims.screenCorner, preset.segments],
  );

  const mats = useMemo(
    () => createDeviceMaterials(platform, preset.physicalMaterials),
    [platform, preset.physicalMaterials],
  );

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      bezelGeo.dispose();
      screenGeo.dispose();
      mats.dispose();
    };
  }, [chassisGeo, bezelGeo, screenGeo, mats]);

  const screenTexture = useScreenTexture(
    { platform, screenIndex, mode, title, accent, radius },
    preset.profile,
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const zBase = dims.depth / 2 + 0.002;
    if (screenRef.current) {
      screenRef.current.position.z = damp(screenRef.current.position.z, zBase + exploded * 0.24, 9, dt);
    }
    if (glassRef.current) {
      glassRef.current.position.z = damp(glassRef.current.position.z, zBase + 0.003 + exploded * 0.42, 9, dt);
    }
    if (layerARef.current) {
      layerARef.current.position.z = damp(layerARef.current.position.z, zBase + 0.005 + exploded * 0.62, 9, dt);
      layerARef.current.visible = exploded > 0.04;
    }
    if (layerBRef.current) {
      layerBRef.current.position.z = damp(layerBRef.current.position.z, zBase + 0.006 + exploded * 0.84, 9, dt);
      layerBRef.current.visible = exploded > 0.04;
    }
  });

  const handleScreenClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactiveScreen || !onScreenTap) return;
    e.stopPropagation();
    onScreenTap();
  };

  return (
    <group name={`device-${platform}`}>
      {/* Metallic chassis */}
      <mesh geometry={chassisGeo} material={mats.frame} castShadow={preset.shadows} receiveShadow={preset.shadows} />

      {/* Rear panel inset */}
      <mesh position={[0, 0, -dims.depth / 2 - 0.001]} rotation={[0, Math.PI, 0]} geometry={bezelGeo} material={mats.backGlass} />

      {/* Front bezel */}
      <mesh position={[0, 0, dims.depth / 2 + 0.0005]} geometry={bezelGeo} material={mats.bezel} />

      {/* Dynamic Screen Surface */}
      <mesh
        ref={screenRef}
        position={[0, 0, dims.depth / 2 + 0.002]}
        geometry={screenGeo}
        onClick={handleScreenClick}
      >
        <meshBasicMaterial map={screenTexture} toneMapped={false} />
      </mesh>

      {/* Subtle glass reflection overlay */}
      <mesh ref={glassRef} position={[0, 0, dims.depth / 2 + 0.005]} geometry={screenGeo}>
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.045}
          roughness={0.08}
          metalness={0.35}
          depthWrite={false}
        />
      </mesh>

      {/* Exploded UI layer slices (visible during assembly view) */}
      <mesh ref={layerARef} visible={false} position={[0, 0.24, dims.depth / 2 + 0.01]}>
        <planeGeometry args={[dims.screenWidth * 0.84, 0.34]} />
        <meshStandardMaterial color={accent} transparent opacity={0.28} roughness={0.3} />
      </mesh>
      <mesh ref={layerBRef} visible={false} position={[0, -0.45, dims.depth / 2 + 0.01]}>
        <planeGeometry args={[dims.screenWidth * 0.84, 0.2]} />
        <meshStandardMaterial color="#60A5FA" transparent opacity={0.28} roughness={0.3} />
      </mesh>

      {/* Side controls */}
      {isIos ? (
        <>
          <mesh position={[dims.width / 2 + 0.004, 0.18, 0]} material={mats.button}>
            <boxGeometry args={[0.012, 0.18, 0.018]} />
          </mesh>
          <mesh position={[-dims.width / 2 - 0.004, 0.26, 0]} material={mats.button}>
            <boxGeometry args={[0.012, 0.12, 0.018]} />
          </mesh>
          <mesh position={[-dims.width / 2 - 0.004, 0.1, 0]} material={mats.button}>
            <boxGeometry args={[0.012, 0.12, 0.018]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[dims.width / 2 + 0.004, 0.24, 0]} material={mats.button}>
            <boxGeometry args={[0.012, 0.22, 0.018]} />
          </mesh>
          <mesh position={[dims.width / 2 + 0.004, -0.02, 0]} material={mats.button}>
            <boxGeometry args={[0.012, 0.12, 0.018]} />
          </mesh>
        </>
      )}

      {/* Bottom USB-C / Charging port detail */}
      <mesh position={[0, -dims.height / 2 + 0.002, 0]} material={mats.bezel}>
        <boxGeometry args={[0.12, 0.01, 0.024]} />
      </mesh>

      {/* Rear camera module: horizontal visor bar (Android) vs triple-lens square (iOS) */}
      {isIos ? (
        <group position={[0.16, dims.height / 2 - 0.24, -dims.depth / 2 - 0.014]}>
          <mesh material={mats.cameraBump}>
            <boxGeometry args={[0.28, 0.28, 0.022]} />
          </mesh>
          {(
            [
              [-0.06, 0.06],
              [-0.06, -0.06],
              [0.06, 0.0],
            ] as [number, number][]
          ).map(([lx, ly], idx) => (
            <group key={idx} position={[lx, ly, -0.014]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.lensRing}>
                <cylinderGeometry args={[0.046, 0.046, 0.01, 20]} />
              </mesh>
              <mesh position={[0, 0, -0.005]} rotation={[Math.PI / 2, 0, 0]} material={mats.lensGlass}>
                <cylinderGeometry args={[0.032, 0.032, 0.004, 18]} />
              </mesh>
            </group>
          ))}
        </group>
      ) : (
        <group position={[0, dims.height / 2 - 0.26, -dims.depth / 2 - 0.015]}>
          <mesh material={mats.cameraBump}>
            <boxGeometry args={[dims.width - 0.05, 0.18, 0.024]} />
          </mesh>
          {[-0.16, 0.02, 0.18].map((lx, idx) => (
            <group key={idx} position={[lx, 0, -0.014]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.lensRing}>
                <cylinderGeometry args={[0.042, 0.042, 0.01, 20]} />
              </mesh>
              <mesh position={[0, 0, -0.005]} rotation={[Math.PI / 2, 0, 0]} material={mats.lensGlass}>
                <cylinderGeometry args={[0.028, 0.028, 0.004, 18]} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
