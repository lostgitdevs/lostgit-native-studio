export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

export function rangeProgress(progress: number, start: number, end: number): number {
  if (end <= start) return 0;
  return clamp01((progress - start) / (end - start));
}
