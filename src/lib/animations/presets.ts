import { DURATIONS } from "./durations";
import { EASINGS } from "./easings";

export const MOTION_PRESETS = {
  stagger: {
    tight: 0.04,
    normal: 0.075,
    relaxed: 0.11,
  },
  distance: {
    entranceY: 22,
    entranceSmallY: 12,
    exitY: -12,
    parallaxPx: 44,
  },
  hover: {
    magneticStrength: 0.22,
    tiltDeg: 5,
    cardLiftY: -3,
  },
  scroll: {
    triggerStart: "top 86%",
    triggerOnce: true,
    scrubSmooth: 0.6,
  },
  breakpoints: {
    mobile: "(max-width: 767px)",
    tablet: "(min-width: 768px) and (max-width: 1023px)",
    desktop: "(min-width: 1024px)",
    reducedMotion: "(prefers-reduced-motion: reduce)",
  },
  revealDefaults: {
    duration: DURATIONS.card,
    ease: EASINGS.out,
  },
} as const;
