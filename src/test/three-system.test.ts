import { describe, expect, it } from "vitest";
import { sampleStoryCamera } from "@/lib/three/cameraPaths";
import { clamp01, rangeProgress } from "@/lib/three/math";
import { mapPreferenceToProfile } from "@/lib/three/qualityPresets";
import { ECOMMERCE_SCREENS } from "@/stores/experienceStore";

describe("Phase 03 3D utilities and presets", () => {
  it("maps quality preferences to profiles accurately", () => {
    expect(mapPreferenceToProfile("auto", "ultra")).toBe("ultra");
    expect(mapPreferenceToProfile("high", "medium")).toBe("ultra");
    expect(mapPreferenceToProfile("balanced", "ultra")).toBe("high");
    expect(mapPreferenceToProfile("performance", "ultra")).toBe("medium");
    expect(mapPreferenceToProfile("disabled", "ultra")).toBe("low");
  });

  it("samples story camera presets across normalized progress", () => {
    const start = sampleStoryCamera(0.05);
    const explode = sampleStoryCamera(0.3);
    const end = sampleStoryCamera(0.98);
    expect(start.fov).toBe(38);
    expect(explode.position[0]).toBeLessThan(0);
    expect(end.fov).toBe(36);
  });

  it("computes clamped ranges and includes all 10 e-commerce screens", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(rangeProgress(0.3, 0.2, 0.4)).toBeCloseTo(0.5);
    expect(ECOMMERCE_SCREENS).toHaveLength(10);
  });
});
