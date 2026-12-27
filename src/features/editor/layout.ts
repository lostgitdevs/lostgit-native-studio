import { SCREEN_H, SCREEN_W, resolveProps } from "@/features/editor/ops";
import type { AppComponent, Platform } from "@/types";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const EDITOR_EMPTY_CONTAINER_MIN: Record<string, { w: number; h: number }> = {
  column: { w: 160, h: 120 },
  row: { w: 220, h: 80 },
  container: { w: 160, h: 120 },
  stack: { w: 180, h: 140 },
  grid: { w: 240, h: 160 },
};

export function rectsIntersect(a: Rect, b: Rect, padding = 4): boolean {
  return !(
    a.x + a.w + padding <= b.x ||
    b.x + b.w + padding <= a.x ||
    a.y + a.h + padding <= b.y ||
    b.y + b.h + padding <= a.y
  );
}

/**
 * Finds a predictable non-overlapping initial coordinate for a newly inserted component.
 */
export function findNonOverlappingPosition(params: {
  existing: AppComponent[];
  w: number;
  h: number;
  parentId?: string | null;
  frameW?: number;
  frameH?: number;
  platform?: Platform;
  startY?: number;
}): { x: number; y: number } {
  const {
    existing,
    w,
    h,
    parentId = null,
    frameW = SCREEN_W,
    frameH = SCREEN_H,
    platform = "android",
    startY = 88,
  } = params;

  const siblings = existing.filter((c) => c.parentId === parentId);
  const siblingRects: Rect[] = siblings.map((s) => {
    const rp = resolveProps(s, platform);
    return { x: rp.x, y: rp.y, w: rp.w, h: rp.h };
  });

  // Candidate grid across valid logical frame bounds
  const marginX = parentId ? 8 : 16;
  const maxX = Math.max(marginX, frameW - w - marginX);
  const maxY = Math.max(startY, frameH - h - 16);
  const stepY = 16;
  const stepX = 16;

  // 1. Scan top-to-bottom below header / appbar area for first clean non-overlapping slot
  for (let y = startY; y <= maxY; y += stepY) {
    for (let x = marginX; x <= maxX; x += stepX) {
      const candidate: Rect = { x, y, w, h };
      if (!siblingRects.some((r) => rectsIntersect(candidate, r, 8))) {
        return { x: Math.round(x), y: Math.round(y) };
      }
    }
  }

  // 2. Fallback: find first non-overlapping slot extending vertically in scrollable screen space
  const maxBottom = siblingRects.reduce((acc, r) => Math.max(acc, r.y + r.h), startY - 12);
  for (let y = Math.round(maxBottom + 12); y <= Math.round(maxBottom + h * 4 + 200); y += stepY) {
    for (let x = marginX; x <= maxX; x += stepX) {
      const candidate: Rect = { x, y, w, h };
      if (!siblingRects.some((r) => rectsIntersect(candidate, r, 8))) {
        return { x: Math.round(x), y: Math.round(y) };
      }
    }
  }

  return {
    x: marginX,
    y: Math.round(maxBottom + 12),
  };
}

/**
 * Converts pointer client coordinates into logical canvas frame coordinates across any zoom level.
 */
export function clientPointToFrameCoords(params: {
  clientX: number;
  clientY: number;
  frameRect: Pick<DOMRect, "left" | "top">;
  zoom: number;
}): { x: number; y: number } {
  const safeZoom = Math.max(0.1, params.zoom);
  return {
    x: Math.round((params.clientX - params.frameRect.left) / safeZoom),
    y: Math.round((params.clientY - params.frameRect.top) / safeZoom),
  };
}

/**
 * Calculates updated bounds for all 8 Figma-style resize handles with aspect lock & center resize.
 */
export function computeResizeRect(params: {
  handle: ResizeHandle;
  orig: Rect;
  dx: number;
  dy: number;
  keepAspect?: boolean;
  fromCenter?: boolean;
  minW?: number;
  minH?: number;
  maxW?: number;
  maxH?: number;
}): Rect {
  const {
    handle,
    orig,
    dx,
    dy,
    keepAspect = false,
    fromCenter = false,
    minW = 20,
    minH = 16,
    maxW = 1200,
    maxH = 2000,
  } = params;

  let left = orig.x;
  let top = orig.y;
  let right = orig.x + orig.w;
  let bottom = orig.y + orig.h;

  if (handle.includes("e")) right = orig.x + orig.w + dx;
  if (handle.includes("s")) bottom = orig.y + orig.h + dy;
  if (handle.includes("w")) left = orig.x + dx;
  if (handle.includes("n")) top = orig.y + dy;

  if (fromCenter) {
    if (handle.includes("e")) left = orig.x - dx;
    if (handle.includes("w")) right = orig.x + orig.w - dx;
    if (handle.includes("s")) top = orig.y - dy;
    if (handle.includes("n")) bottom = orig.y + orig.h - dy;
  }

  let nextW = Math.min(maxW, Math.max(minW, right - left));
  let nextH = Math.min(maxH, Math.max(minH, bottom - top));

  if (keepAspect && orig.w > 0 && orig.h > 0) {
    const aspect = orig.w / orig.h;
    if (handle === "n" || handle === "s") {
      nextW = Math.min(maxW, Math.max(minW, nextH * aspect));
    } else if (handle === "e" || handle === "w") {
      nextH = Math.min(maxH, Math.max(minH, nextW / aspect));
    } else {
      if (Math.abs(dx) >= Math.abs(dy)) {
        nextH = Math.min(maxH, Math.max(minH, nextW / aspect));
      } else {
        nextW = Math.min(maxW, Math.max(minW, nextH * aspect));
      }
    }
  }

  const finalX = handle.includes("w") && !fromCenter
    ? orig.x + orig.w - nextW
    : fromCenter && (handle.includes("e") || handle.includes("w"))
      ? orig.x + (orig.w - nextW) / 2
      : left;

  const finalY = handle.includes("n") && !fromCenter
    ? orig.y + orig.h - nextH
    : fromCenter && (handle.includes("n") || handle.includes("s"))
      ? orig.y + (orig.h - nextH) / 2
      : top;

  return {
    x: Math.round(finalX),
    y: Math.round(finalY),
    w: Math.round(nextW),
    h: Math.round(nextH),
  };
}
