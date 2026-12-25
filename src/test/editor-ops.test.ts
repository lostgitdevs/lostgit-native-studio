import { describe, expect, it } from "vitest";
import { copyPlatformStyle, isHiddenOn, resetOverride, resolveProps, writeProps } from "@/features/editor/ops";
import type { AppComponent } from "@/types";

const base: AppComponent = {
  id: "c1", type: "button", name: "Button", parentId: null, locked: false,
  props: { x: 0, y: 0, w: 100, h: 40, background: "#111111" }, overrides: {}, actions: {}, binding: null,
};

describe("platform inheritance", () => {
  it("applies shared properties to both platforms", () => {
    const c = writeProps(base, "shared", { background: "#222222" });
    expect(resolveProps(c, "android").background).toBe("#222222");
    expect(resolveProps(c, "ios").background).toBe("#222222");
  });

  it("keeps an Android override out of the iOS preview", () => {
    const c = writeProps(base, "android", { background: "#00ff00" });
    expect(resolveProps(c, "android").background).toBe("#00ff00");
    expect(resolveProps(c, "ios").background).toBe("#111111");
  });

  it("keeps an iOS override out of the Android preview", () => {
    const c = writeProps(base, "ios", { hidden: true });
    expect(isHiddenOn(c, "ios")).toBe(true);
    expect(isHiddenOn(c, "android")).toBe(false);
  });

  it("resets an overridden property to the shared value", () => {
    const c = resetOverride(writeProps(base, "ios", { background: "#0000ff" }), "ios", "background");
    expect(resolveProps(c, "ios").background).toBe("#111111");
  });

  it("copies Android styling to iOS", () => {
    const c = copyPlatformStyle(writeProps(base, "android", { radius: 4 }), "android", "ios");
    expect(resolveProps(c, "ios").radius).toBe(4);
  });
});
