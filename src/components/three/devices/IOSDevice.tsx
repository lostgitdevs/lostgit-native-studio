"use client";

import type { QualityPreset } from "@/lib/three/qualityPresets";
import { useExperienceStore } from "@/stores/experienceStore";
import { DeviceModel } from "./DeviceModel";

export function IOSDevice({
  preset,
  exploded = 0,
  interactiveScreen = false,
}: {
  preset: QualityPreset;
  exploded?: number;
  interactiveScreen?: boolean;
}) {
  const screenIndex = useExperienceStore((s) => s.activeScreenIndex);
  const mode = useExperienceStore((s) => s.appThemeMode);
  const title = useExperienceStore((s) => s.sharedTitle);
  const sharedAccent = useExperienceStore((s) => s.sharedAccent);
  const iosAccentOverride = useExperienceStore((s) => s.iosAccentOverride);
  const iosRadius = useExperienceStore((s) => s.iosRadius);
  const setActiveScreenIndex = useExperienceStore((s) => s.setActiveScreenIndex);

  return (
    <DeviceModel
      platform="ios"
      screenIndex={screenIndex}
      mode={mode}
      title={title}
      accent={iosAccentOverride ?? sharedAccent}
      radius={iosRadius}
      preset={preset}
      exploded={exploded}
      interactiveScreen={interactiveScreen}
      onScreenTap={() => setActiveScreenIndex(screenIndex + 1)}
    />
  );
}
