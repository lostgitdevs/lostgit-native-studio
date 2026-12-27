import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeZustandStorage } from "@/lib/storage/safeStorage";

export type QualityPreference = "auto" | "high" | "balanced" | "performance" | "disabled";
export type QualityProfile = "ultra" | "high" | "medium" | "low";
export type PlaygroundTarget = "both" | "android" | "ios";
export type CameraAngle = "front" | "rear" | "side";

export const ECOMMERCE_SCREENS = [
  "Splash",
  "Authentication",
  "Home",
  "Product Listing",
  "Product Details",
  "Shopping Cart",
  "Checkout",
  "Order Confirmation",
  "Profile",
  "Settings",
] as const;

export type EcommerceScreenName = (typeof ECOMMERCE_SCREENS)[number];

interface ExperienceState {
  qualityPreference: QualityPreference;
  resolvedProfile: QualityProfile;
  webglSupported: boolean;
  contextLost: boolean;

  // Shared 3D demo application state
  activeScreenIndex: number;
  appThemeMode: "dark" | "light";
  sharedAccent: string;
  sharedTitle: string;
  androidAccentOverride: string | null;
  iosAccentOverride: string | null;
  androidRadius: number;
  iosRadius: number;

  // Interactive playground state
  playgroundTarget: PlaygroundTarget;
  cameraAngle: CameraAngle;
  explodedAmount: number;
  cameraResetNonce: number;
  showHint: boolean;

  // Scroll storytelling state (0..1)
  scrollProgress: number;

  setQualityPreference: (pref: QualityPreference) => void;
  setResolvedProfile: (profile: QualityProfile) => void;
  setWebglSupported: (ok: boolean) => void;
  setContextLost: (lost: boolean) => void;
  setActiveScreenIndex: (idx: number) => void;
  setAppThemeMode: (mode: "dark" | "light") => void;
  setSharedAccent: (hex: string) => void;
  setSharedTitle: (title: string) => void;
  setAndroidAccentOverride: (hex: string | null) => void;
  setIosAccentOverride: (hex: string | null) => void;
  setAndroidRadius: (r: number) => void;
  setIosRadius: (r: number) => void;
  setPlaygroundTarget: (t: PlaygroundTarget) => void;
  setCameraAngle: (angle: CameraAngle) => void;
  setExplodedAmount: (v: number) => void;
  triggerCameraReset: () => void;
  dismissHint: () => void;
  setScrollProgress: (p: number) => void;
  resetPlayground: () => void;
}

export const useExperienceStore = create<ExperienceState>()(
  persist(
    (set) => ({
      qualityPreference: "auto",
      resolvedProfile: "high",
      webglSupported: true,
      contextLost: false,

      activeScreenIndex: 2, // Home screen default
      appThemeMode: "dark",
      sharedAccent: "#8B5CF6",
      sharedTitle: "Atelier Store",
      androidAccentOverride: null,
      iosAccentOverride: null,
      androidRadius: 12,
      iosRadius: 20,

      playgroundTarget: "both",
      cameraAngle: "front",
      explodedAmount: 0,
      cameraResetNonce: 0,
      showHint: true,

      scrollProgress: 0,

      setQualityPreference: (qualityPreference) => set({ qualityPreference }),
      setResolvedProfile: (resolvedProfile) => set({ resolvedProfile }),
      setWebglSupported: (webglSupported) => set({ webglSupported }),
      setContextLost: (contextLost) => set({ contextLost }),
      setActiveScreenIndex: (idx) =>
        set({ activeScreenIndex: ((idx % ECOMMERCE_SCREENS.length) + ECOMMERCE_SCREENS.length) % ECOMMERCE_SCREENS.length }),
      setAppThemeMode: (appThemeMode) => set({ appThemeMode }),
      setSharedAccent: (sharedAccent) => set({ sharedAccent }),
      setSharedTitle: (sharedTitle) => set({ sharedTitle }),
      setAndroidAccentOverride: (androidAccentOverride) => set({ androidAccentOverride }),
      setIosAccentOverride: (iosAccentOverride) => set({ iosAccentOverride }),
      setAndroidRadius: (androidRadius) => set({ androidRadius }),
      setIosRadius: (iosRadius) => set({ iosRadius }),
      setPlaygroundTarget: (playgroundTarget) => set({ playgroundTarget }),
      setCameraAngle: (cameraAngle) => set({ cameraAngle }),
      setExplodedAmount: (explodedAmount) => set({ explodedAmount: Math.min(1, Math.max(0, explodedAmount)) }),
      triggerCameraReset: () => set((s) => ({ cameraResetNonce: s.cameraResetNonce + 1, cameraAngle: "front" })),
      dismissHint: () => set({ showHint: false }),
      setScrollProgress: (scrollProgress) => set({ scrollProgress }),
      resetPlayground: () =>
        set((s) => ({
          activeScreenIndex: 2,
          appThemeMode: "dark",
          sharedAccent: "#8B5CF6",
          sharedTitle: "Atelier Store",
          androidAccentOverride: null,
          iosAccentOverride: null,
          androidRadius: 12,
          iosRadius: 20,
          playgroundTarget: "both",
          cameraAngle: "front",
          explodedAmount: 0,
          cameraResetNonce: s.cameraResetNonce + 1,
        })),
    }),
    {
      name: "lostgit-3d-experience",
      storage: createJSONStorage(() => safeZustandStorage),
      skipHydration: true,
      partialize: (s) => ({ qualityPreference: s.qualityPreference }),
    },
  ),
);
