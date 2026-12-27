export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/** Nine scroll-narrative camera presets corresponding to Scenes 01..09 (progress 0.00 -> 1.00). */
export const STORY_CAMERA_PRESETS: { start: number; end: number; preset: CameraPreset }[] = [
  { start: 0.0, end: 0.12, preset: { position: [0, 0.2, 4.3], target: [0, 0, 0], fov: 38 } }, // Scene 01 — The Idea
  { start: 0.12, end: 0.25, preset: { position: [0.35, 0.3, 3.85], target: [0, 0.05, 0], fov: 39 } }, // Scene 02 — AI to App
  { start: 0.25, end: 0.38, preset: { position: [-1.1, 0.45, 3.9], target: [0, 0, 0.15], fov: 40 } }, // Scene 03 — Exploded Assembly
  { start: 0.38, end: 0.5, preset: { position: [0, 0.15, 4.1], target: [0, 0, 0], fov: 37 } }, // Scene 04 — Visual Builder
  { start: 0.5, end: 0.64, preset: { position: [0, 0.05, 3.95], target: [0, 0, 0], fov: 36 } }, // Scene 05 — One Project, Two Platforms
  { start: 0.64, end: 0.75, preset: { position: [0.6, 0.35, 4.4], target: [0, 0, 0], fov: 40 } }, // Scene 06 — Backend Connections
  { start: 0.75, end: 0.86, preset: { position: [-0.4, 0.1, 4.15], target: [0, 0, 0], fov: 38 } }, // Scene 07 — Native Code
  { start: 0.86, end: 0.94, preset: { position: [0, 0.25, 4.0], target: [0, 0, 0], fov: 38 } }, // Scene 08 — Build & Release
  { start: 0.94, end: 1.0, preset: { position: [0, 0.1, 4.4], target: [0, 0, 0], fov: 36 } }, // Scene 09 — Final CTA
];

export function sampleStoryCamera(progress: number): CameraPreset {
  const p = Math.min(1, Math.max(0, progress));
  for (const entry of STORY_CAMERA_PRESETS) {
    if (p >= entry.start && p <= entry.end) return entry.preset;
  }
  return STORY_CAMERA_PRESETS[0]!.preset;
}
