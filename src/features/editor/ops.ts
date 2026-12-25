// Pure editing rules for the shared application schema. No React, no stores.
import type { AppComponent, ComponentProps, EditScope, Platform, PropKey } from "@/types";

export const SCREEN_W = 360;
export const SCREEN_H = 720;

/** Shared props with the platform's overrides layered on top. */
export function resolveProps(c: AppComponent, platform: Platform): ComponentProps {
  return { ...c.props, ...c.overrides[platform] };
}

export function isOverridden(c: AppComponent, platform: Platform, key: PropKey): boolean {
  const o = c.overrides[platform];
  return o !== undefined && key in o;
}

/** Shared scope writes shared props; a platform scope writes only that platform's overrides. */
export function writeProps(c: AppComponent, scope: EditScope, patch: Partial<ComponentProps>): AppComponent {
  if (scope === "shared") return { ...c, props: { ...c.props, ...patch } };
  return { ...c, overrides: { ...c.overrides, [scope]: { ...c.overrides[scope], ...patch } } };
}

export function resetOverride(c: AppComponent, platform: Platform, key: PropKey): AppComponent {
  const current = { ...c.overrides[platform] };
  delete current[key];
  return { ...c, overrides: { ...c.overrides, [platform]: current } };
}

export function clearOverrides(c: AppComponent, platform: Platform): AppComponent {
  const next = { ...c.overrides };
  delete next[platform];
  return { ...c, overrides: next };
}

/** Makes `to` look like `from` by copying from's resolved styling into to's overrides. */
export function copyPlatformStyle(c: AppComponent, from: Platform, to: Platform): AppComponent {
  const source = c.overrides[from] ?? {};
  return { ...c, overrides: { ...c.overrides, [to]: { ...source } } };
}

export const isHiddenOn = (c: AppComponent, platform: Platform): boolean => resolveProps(c, platform).hidden === true;

export interface Rect { x: number; y: number; w: number; h: number }
export interface Guides { v: number[]; h: number[] }

const snapTo = (v: number, grid: number): number => (grid > 0 ? Math.round(v / grid) * grid : Math.round(v));

/** Snaps a moving rect to the grid, then to edges and centres of other rects and the screen. */
export function snapRect(rect: Rect, others: Rect[], grid: number, threshold = 5): { x: number; y: number; guides: Guides } {
  let x = snapTo(rect.x, grid);
  let y = snapTo(rect.y, grid);
  const guides: Guides = { v: [], h: [] };
  const vLines = [0, SCREEN_W / 2, SCREEN_W, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
  const hLines = [0, SCREEN_H / 2, SCREEN_H, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
  let bestV = threshold + 1;
  for (const line of vLines) {
    for (const off of [0, rect.w / 2, rect.w]) {
      const dist = Math.abs(rect.x + off - line);
      if (dist < bestV) { bestV = dist; x = Math.round(line - off); guides.v = [line]; }
    }
  }
  let bestH = threshold + 1;
  for (const line of hLines) {
    for (const off of [0, rect.h / 2, rect.h]) {
      const dist = Math.abs(rect.y + off - line);
      if (dist < bestH) { bestH = dist; y = Math.round(line - off); guides.h = [line]; }
    }
  }
  return { x, y, guides };
}
