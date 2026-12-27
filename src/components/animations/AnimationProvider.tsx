"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";
import { ensureGsapPlugins } from "@/lib/animations/gsap";

interface AnimationContextValue {
  reducedMotion: boolean;
  pointerEnabled: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  tabVisible: boolean;
}

const AnimationContext = createContext<AnimationContextValue>({
  reducedMotion: false,
  pointerEnabled: false,
  isMobile: false,
  isTablet: false,
  isDesktop: true,
  tabVisible: true,
});

export function AnimationProvider({ children }: { children: ReactNode }) {
  const prefs = useAnimationPreference();
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    ensureGsapPlugins();
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <AnimationContext.Provider
      value={{
        reducedMotion: prefs.reducedMotion,
        pointerEnabled: prefs.pointerEnabled,
        isMobile: prefs.isMobile,
        isTablet: prefs.isTablet,
        isDesktop: prefs.isDesktop,
        tabVisible,
      }}
    >
      {children}
    </AnimationContext.Provider>
  );
}

export function useAnimationContext(): AnimationContextValue {
  return useContext(AnimationContext);
}
