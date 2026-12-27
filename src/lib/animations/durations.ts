/** Centralized duration tokens in seconds (for GSAP) and milliseconds (for CSS/JS). */
export const DURATIONS = {
  micro: 0.14,
  button: 0.2,
  dropdown: 0.2,
  modal: 0.3,
  card: 0.52,
  section: 0.75,
  hero: 1.05,
  page: 0.32,
} as const;

export const DURATIONS_MS = {
  micro: 140,
  button: 200,
  dropdown: 200,
  modal: 300,
  card: 520,
  section: 750,
  hero: 1050,
  page: 320,
} as const;
