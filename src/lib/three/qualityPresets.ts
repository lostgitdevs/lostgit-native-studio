import type { QualityPreference, QualityProfile } from "@/stores/experienceStore";

export interface QualityPreset {
  profile: QualityProfile;
  dpr: [number, number];
  shadows: boolean;
  envIntensity: number;
  particles: number;
  segments: number;
  physicalMaterials: boolean;
  shadersEnabled: boolean;
}

export const QUALITY_PRESETS: Record<QualityProfile, QualityPreset> = {
  ultra: {
    profile: "ultra",
    dpr: [1, 2],
    shadows: true,
    envIntensity: 1.05,
    particles: 96,
    segments: 18,
    physicalMaterials: true,
    shadersEnabled: true,
  },
  high: {
    profile: "high",
    dpr: [1, 1.75],
    shadows: true,
    envIntensity: 0.9,
    particles: 64,
    segments: 14,
    physicalMaterials: true,
    shadersEnabled: true,
  },
  medium: {
    profile: "medium",
    dpr: [1, 1.35],
    shadows: false,
    envIntensity: 0.7,
    particles: 28,
    segments: 10,
    physicalMaterials: false,
    shadersEnabled: true,
  },
  low: {
    profile: "low",
    dpr: [1, 1],
    shadows: false,
    envIntensity: 0.5,
    particles: 0,
    segments: 6,
    physicalMaterials: false,
    shadersEnabled: false,
  },
};

export function mapPreferenceToProfile(pref: QualityPreference, detected: QualityProfile): QualityProfile {
  switch (pref) {
    case "disabled":
      return "low";
    case "performance":
      return "medium";
    case "balanced":
      return "high";
    case "high":
      return "ultra";
    case "auto":
    default:
      return detected;
  }
}
