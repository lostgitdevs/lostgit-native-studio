"use client";

import type { QualityPreset } from "@/lib/three/qualityPresets";
import { useExperienceStore } from "@/stores/experienceStore";
import { DeviceModel } from "./DeviceModel";

export function AndroidDevice({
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
  const androidAccentOverride = useExperienceStore((s) => s.androidAccentOverride);
  const androidRadius = useExperienceStore((s) => s.androidRadius);
  const setActiveScreenIndex = useExperienceStore((s) => s.setActiveScreenIndex);

  return (
    <DeviceModel
      platform="android"
      screenIndex={screenIndex}
      mode={mode}
      title={title}
      accent={androidAccentOverride ?? sharedAccent}
      radius={androidRadius}
      preset={preset}
      exploded={exploded}
      interactiveScreen={interactiveScreen}
      onScreenTap={() => setActiveScreenIndex(screenIndex + 1)}
    />
  );
}
