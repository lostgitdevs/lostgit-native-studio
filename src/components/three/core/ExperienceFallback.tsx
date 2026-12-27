"use client";

import { DeviceFrame } from "@/components/showcase/DeviceFrame";
import { DeviceScreen } from "@/components/showcase/DeviceScreen";
import { ECOMMERCE_SCREENS, useExperienceStore } from "@/stores/experienceStore";

export function ExperienceFallback({ label = "2D Interactive Fallback" }: { label?: string }) {
  const activeScreenIndex = useExperienceStore((s) => s.activeScreenIndex);
  const mode = useExperienceStore((s) => s.appThemeMode);
  const title = useExperienceStore((s) => s.sharedTitle);
  const sharedAccent = useExperienceStore((s) => s.sharedAccent);
  const androidOverride = useExperienceStore((s) => s.androidAccentOverride);
  const iosOverride = useExperienceStore((s) => s.iosAccentOverride);
  const target = useExperienceStore((s) => s.playgroundTarget);

  const screenName = ECOMMERCE_SCREENS[activeScreenIndex] ?? "Home";

  return (
    <div
      data-fallback-scene
      className="w-full rounded-2xl border border-border bg-subtle/80 dot-grid p-6 flex flex-col items-center justify-center gap-4"
    >
      <div className="text-[11px] font-mono text-muted-foreground">{label} · Screen: {screenName}</div>
      <div className="flex flex-wrap items-center justify-center gap-6">
        {(target === "both" || target === "android") && (
          <DeviceFrame platform="android" mode={mode} className="w-[244px]">
            <DeviceScreen
              platform="android"
              mode={mode}
              title={title}
              subtitle={`Screen: ${screenName}`}
              primaryColor={androidOverride ?? sharedAccent}
              ctaLabel="Continue"
            />
          </DeviceFrame>
        )}
        {(target === "both" || target === "ios") && (
          <DeviceFrame platform="ios" mode={mode} className="w-[244px]">
            <DeviceScreen
              platform="ios"
              mode={mode}
              title={title}
              subtitle={`Screen: ${screenName}`}
              primaryColor={iosOverride ?? sharedAccent}
              ctaLabel="Continue"
            />
          </DeviceFrame>
        )}
      </div>
    </div>
  );
}
