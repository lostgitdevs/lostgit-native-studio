"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useDeviceCapabilities } from "@/hooks/three/useDeviceCapabilities";
import { useWebGLSupport } from "@/hooks/three/useWebGLSupport";
import { mapPreferenceToProfile, QUALITY_PRESETS } from "@/lib/three/qualityPresets";
import { type QualityProfile, useExperienceStore } from "@/stores/experienceStore";

/** Resolves effective rendering profile with hysteresis for automatic FPS downgrades. */
export function useAdaptiveQuality() {
  const { supported, checked } = useWebGLSupport();
  const { recommendedProfile } = useDeviceCapabilities();
  const reducedMotion = useReducedMotion();

  const qualityPreference = useExperienceStore((s) => s.qualityPreference);
  const resolvedProfile = useExperienceStore((s) => s.resolvedProfile);
  const contextLost = useExperienceStore((s) => s.contextLost);
  const setResolvedProfile = useExperienceStore((s) => s.setResolvedProfile);
  const setWebglSupported = useExperienceStore((s) => s.setWebglSupported);

  const slowFramesRef = useRef(0);

  useEffect(() => {
    setWebglSupported(supported);
  }, [supported, setWebglSupported]);

  useEffect(() => {
    if (!checked) return;
    if (!supported || contextLost || qualityPreference === "disabled") {
      setResolvedProfile("low");
      return;
    }
    const base = mapPreferenceToProfile(qualityPreference, recommendedProfile);
    const finalProfile: QualityProfile =
      reducedMotion && (base === "ultra" || base === "high") ? "medium" : base;
    setResolvedProfile(finalProfile);
  }, [checked, supported, contextLost, qualityPreference, recommendedProfile, reducedMotion, setResolvedProfile]);

  const reportFrameDelta = (deltaSec: number) => {
    if (qualityPreference !== "auto") return;
    // Hysteresis: downgrade only after 45 consecutive slow frames (> 38ms ~ < 26 FPS)
    if (deltaSec > 0.038) {
      slowFramesRef.current += 1;
      if (slowFramesRef.current > 45) {
        slowFramesRef.current = 0;
        if (resolvedProfile === "ultra") setResolvedProfile("high");
        else if (resolvedProfile === "high") setResolvedProfile("medium");
      }
    } else {
      slowFramesRef.current = Math.max(0, slowFramesRef.current - 1);
    }
  };

  const isWebGLActive =
    checked &&
    supported &&
    !contextLost &&
    qualityPreference !== "disabled" &&
    resolvedProfile !== "low";

  return {
    profile: resolvedProfile,
    preset: QUALITY_PRESETS[resolvedProfile],
    isWebGLActive,
    reducedMotion,
    reportFrameDelta,
  };
}
