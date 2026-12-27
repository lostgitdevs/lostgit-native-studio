import * as THREE from "three";

export interface DeviceMaterialSet {
  frame: THREE.Material;
  backGlass: THREE.Material;
  cameraBump: THREE.Material;
  lensRing: THREE.Material;
  lensGlass: THREE.Material;
  button: THREE.Material;
  bezel: THREE.Material;
  dispose: () => void;
}

export function createDeviceMaterials(
  kind: "android" | "ios",
  physical: boolean,
): DeviceMaterialSet {
  const frameColor = kind === "android" ? "#262830" : "#3a393f";
  const backColor = kind === "android" ? "#16171d" : "#222126";

  const frame = physical
    ? new THREE.MeshPhysicalMaterial({
        color: frameColor,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.35,
        clearcoatRoughness: 0.2,
      })
    : new THREE.MeshStandardMaterial({
        color: frameColor,
        metalness: 0.82,
        roughness: 0.28,
      });

  const backGlass = physical
    ? new THREE.MeshPhysicalMaterial({
        color: backColor,
        metalness: 0.15,
        roughness: 0.32,
        clearcoat: 0.6,
        clearcoatRoughness: 0.15,
      })
    : new THREE.MeshStandardMaterial({
        color: backColor,
        metalness: 0.15,
        roughness: 0.36,
      });

  const cameraBump = new THREE.MeshStandardMaterial({
    color: kind === "android" ? "#121318" : "#2b2a30",
    metalness: 0.65,
    roughness: 0.28,
  });

  const lensRing = new THREE.MeshStandardMaterial({
    color: "#6b7280",
    metalness: 0.92,
    roughness: 0.18,
  });

  const lensGlass = new THREE.MeshStandardMaterial({
    color: "#0b1120",
    metalness: 0.4,
    roughness: 0.08,
  });

  const button = new THREE.MeshStandardMaterial({
    color: frameColor,
    metalness: 0.9,
    roughness: 0.22,
  });

  const bezel = new THREE.MeshStandardMaterial({
    color: "#09090b",
    metalness: 0.1,
    roughness: 0.45,
  });

  return {
    frame,
    backGlass,
    cameraBump,
    lensRing,
    lensGlass,
    button,
    bezel,
    dispose: () => {
      frame.dispose();
      backGlass.dispose();
      cameraBump.dispose();
      lensRing.dispose();
      lensGlass.dispose();
      button.dispose();
      bezel.dispose();
    },
  };
}
