import { describe, expect, it } from "vitest";
import { normalizeProgress } from "@/lib/animations/scroll";
import { canUsePointerEffects, resolveReducedMotion } from "@/lib/animations/utilities";

describe("animation preferences and utilities", () => {
  it("resolves reduced motion preference accurately", () => {
    expect(resolveReducedMotion("reduced", false)).toBe(true);
    expect(resolveReducedMotion("full", true)).toBe(false);
    expect(resolveReducedMotion("system", true)).toBe(true);
    expect(resolveReducedMotion("system", false)).toBe(false);
  });

  it("disables pointer effects on touch devices or reduced motion", () => {
    expect(canUsePointerEffects(false, false)).toBe(true);
    expect(canUsePointerEffects(true, false)).toBe(false);
    expect(canUsePointerEffects(false, true)).toBe(false);
  });

  it("clamps normalized scroll progress for Phase 03 timelines", () => {
    expect(normalizeProgress(-0.5)).toBe(0);
    expect(normalizeProgress(0.42)).toBe(0.42);
    expect(normalizeProgress(1.8)).toBe(1);
    expect(normalizeProgress(Number.NaN)).toBe(0);
  });
});
