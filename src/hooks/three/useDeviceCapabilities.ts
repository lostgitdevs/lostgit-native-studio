"use client";

import { useEffect, useState } from "react";
import type { QualityProfile } from "@/stores/experienceStore";

export interface DeviceCapabilities {
  cores: number;
  memoryGb: number;
  isLowEnd: boolean;
  recommendedProfile: QualityProfile;
}

export function useDeviceCapabilities(): DeviceCapabilities {
  const [caps, setCaps] = useState<DeviceCapabilities>({
    cores: 8,
    memoryGb: 8,
    isLowEnd: false,
    recommendedProfile: "high",
  });

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = nav.hardwareConcurrency ?? 4;
    const memoryGb = nav.deviceMemory ?? 4;
    const isSmall = window.innerWidth < 768;

    let recommendedProfile: QualityProfile = "high";
    if (cores <= 2 || memoryGb <= 2) {
      recommendedProfile = "low";
    } else if (isSmall || cores <= 4 || memoryGb <= 4) {
      recommendedProfile = "medium";
    } else if (cores >= 8 && memoryGb >= 8) {
      recommendedProfile = "ultra";
    }

    setCaps({
      cores,
      memoryGb,
      isLowEnd: recommendedProfile === "low",
      recommendedProfile,
    });
  }, []);

  return caps;
}
