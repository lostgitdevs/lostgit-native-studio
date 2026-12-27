import { describe, expect, it } from "vitest";
import { blankApp } from "@/data/apps";
import { buildNativeExportArchive, compileNativeProject } from "@/features/codegen";
import {
  escapeKotlinString,
  escapeSwiftString,
  escapeXml,
  sanitizeArchivePath,
  sanitizeBundleId,
  sanitizePackageName,
  toCamelCase,
} from "@/features/codegen/shared/safety";
import { writeProps } from "@/features/editor/ops";
import type { AppSchema } from "@/types";

describe("Phase 07 Advanced Native Source Code Generation Engine", () => {
  it("sanitizes identifiers, archive paths, Kotlin/Swift string literals, and XML safely", () => {
    expect(escapeKotlinString('Price $10 "Promo"\nLine2')).toBe('Price \\$10 \\"Promo\\"\\nLine2');
    expect(escapeSwiftString('User \\ "Quote"\nEnd')).toBe('User \\\\ \\"Quote\\"\\nEnd');
    expect(escapeXml(`O'Reilly & <Co>`)).toBe("O&apos;Reilly &amp; &lt;Co&gt;");
    expect(sanitizeArchivePath("../../etc/passwd")).toBe("etc/passwd");
    expect(sanitizePackageName("com.example.shopping").valid).toBe(true);
    expect(sanitizePackageName("Invalid Pkg!").valid).toBe(false);
    expect(sanitizeBundleId("com.example.ShoppingApp").valid).toBe(true);
    expect(toCamelCase("class")).toBe("classProp");
  });

  it("reports broken navigation routes and fails strict mode compilation when invalid", () => {
    const app = blankApp("BrokenNav", "#2563EB", "dark");
    app.screens[0]!.components.push({
      id: "btn_broken",
      type: "button",
      name: "Broken Button",
      parentId: null,
      locked: false,
      props: { x: 20, y: 200, w: 200, h: 48, text: "Go Missing" },
      overrides: {},
      actions: { onClick: { type: "navigate", screenId: "missing_screen_id" } },
      binding: null,
    });

    const strict = compileNativeProject(app, {
      target: "both",
      applicationName: "BrokenNav",
      packageName: "com.lostgit.broken",
      bundleId: "com.lostgit.broken",
      strictMode: true,
    });
    expect(strict.success).toBe(false);
    expect(strict.diagnostics.some((d) => d.code === "INVALID_ROUTE" && d.componentId === "btn_broken")).toBe(true);
  });

  it("executes Mandatory End-to-End Acceptance Scenario: LostGit Native Shopping (Kotlin + SwiftUI + Overrides + SourceMap + ZIP + Determinism)", () => {
    // Steps 1-9: Build "LostGit Native Shopping" with 4 screens, cartCount=0, shared blue, Android radius 8, iOS radius 24
    const shoppingApp: AppSchema = {
      schemaVersion: 1,
      name: "LostGit Native Shopping",
      theme: { mode: "dark", primary: "#2563EB", font: "Geist" },
      initialScreenId: "scr_home",
      screens: [
        {
          id: "scr_home",
          name: "Home",
          components: [
            { id: "h_bar", type: "appbar", name: "AppBar", parentId: null, locked: false, props: { x: 0, y: 0, w: 360, h: 56, text: "LostGit Native Shopping" }, overrides: {}, actions: {}, binding: null },
            { id: "h_title", type: "heading", name: "Hero Heading", parentId: null, locked: false, props: { x: 16, y: 72, w: 328, h: 36, text: "Featured Gear", fontSize: 24 }, overrides: {}, actions: {}, binding: null },
            { id: "h_card", type: "card", name: "Product Card", parentId: null, locked: false, props: { x: 16, y: 120, w: 328, h: 160, radius: 14 }, overrides: {}, actions: {}, binding: null },
            { id: "h_img", type: "image", name: "Product Image", parentId: "h_card", locked: false, props: { x: 0, y: 0, w: 120, h: 100, radius: 10 }, overrides: {}, actions: {}, binding: null },
            { id: "h_price", type: "text", name: "Price", parentId: "h_card", locked: false, props: { x: 0, y: 104, w: 120, h: 20, text: "$149.00" }, overrides: {}, actions: {}, binding: null },
            {
              id: "btn_add_cart",
              type: "button",
              name: "Add to Cart",
              parentId: null,
              locked: false,
              props: { x: 16, y: 540, w: 328, h: 52, text: "Add to Cart", background: "#2563EB", color: "#FFFFFF", radius: 12 },
              overrides: { android: { radius: 8 }, ios: { radius: 24 } },
              actions: { onClick: { type: "setVariable", name: "cartCount", operation: "increment", value: "1" } },
              binding: null,
            },
            { id: "h_nav", type: "bottomnav", name: "BottomNav", parentId: null, locked: false, props: { x: 0, y: 656, w: 360, h: 64, items: ["Home", "Product Details", "Shopping Cart", "Profile"], active: 0 }, overrides: {}, actions: {}, binding: null },
          ],
        },
        {
          id: "scr_details",
          name: "Product Details",
          components: [
            { id: "d_title", type: "heading", name: "Details Heading", parentId: null, locked: false, props: { x: 16, y: 72, w: 328, h: 36, text: "Overshirt Specs" }, overrides: {}, actions: {}, binding: null },
            {
              id: "d_go_cart",
              type: "button",
              name: "Open Cart",
              parentId: null,
              locked: false,
              props: { x: 16, y: 540, w: 328, h: 48, text: "View Cart" },
              overrides: {},
              actions: { onClick: { type: "navigate", screenId: "scr_cart" } },
              binding: null,
            },
          ],
        },
        {
          id: "scr_cart",
          name: "Shopping Cart",
          components: [
            { id: "c_counter", type: "text", name: "Cart Counter", parentId: null, locked: false, props: { x: 16, y: 80, w: 200, h: 24, text: "0" }, overrides: {}, actions: {}, binding: { kind: "variable", value: "cartCount" } },
          ],
        },
        {
          id: "scr_profile",
          name: "Profile",
          components: [
            { id: "p_head", type: "heading", name: "Profile Title", parentId: null, locked: false, props: { x: 16, y: 80, w: 200, h: 32, text: "Profile" }, overrides: {}, actions: {}, binding: null },
          ],
        },
      ],
      navigation: {
        type: "tabs",
        routes: [
          { screenId: "scr_home", label: "Home", icon: "home" },
          { screenId: "scr_details", label: "Product Details", icon: "search" },
          { screenId: "scr_cart", label: "Shopping Cart", icon: "cart" },
          { screenId: "scr_profile", label: "Profile", icon: "user" },
        ],
      },
      variables: [{ id: "v_cart", name: "cartCount", type: "number", value: "0" }],
      workflows: [],
    };

    const opts = {
      target: "both" as const,
      applicationName: "LostGit Native Shopping",
      packageName: "com.example.shopping",
      bundleId: "com.example.shopping",
      includeTests: true,
      includeDocs: true,
      strictMode: true,
    };

    // Steps 12-14: Compile Android & iOS and inspect Source Maps
    const compiled1 = compileNativeProject(shoppingApp, opts);
    expect(compiled1.success).toBe(true);
    expect(compiled1.files.length).toBeGreaterThanOrEqual(24);

    const homeKt = compiled1.files.find((f) => f.path.endsWith("/ui/screens/HomeScreen.kt"))?.content ?? "";
    const homeSwift = compiled1.files.find((f) => f.path.endsWith("/Views/Screens/HomeView.swift"))?.content ?? "";
    const appStateKt = compiled1.files.find((f) => f.path.endsWith("/state/AppState.kt"))?.content ?? "";
    const appStateSwift = compiled1.files.find((f) => f.path.endsWith("/State/AppState.swift"))?.content ?? "";

    expect(homeKt).toContain("RoundedCornerShape(8.dp)");
    expect(homeKt).toContain('appState.incrementInt("cartCount", 1)');
    expect(appStateKt).toContain("val cartCount: Int = 0");

    expect(homeSwift).toContain("RoundedRectangle(cornerRadius: 24, style: .continuous)");
    expect(homeSwift).toContain('state.incrementInt("cartCount", by: 1)');
    expect(appStateSwift).toContain("@Published var cartCount: Int = 0");

    // Step 14: Source map locates Add to Cart button in both targets
    const ktLoc = compiled1.sourceMap.find((l) => l.componentId === "btn_add_cart" && l.platform === "android");
    const swiftLoc = compiled1.sourceMap.find((l) => l.componentId === "btn_add_cart" && l.platform === "ios");
    expect(ktLoc && ktLoc.endLine >= ktLoc.startLine).toBe(true);
    expect(swiftLoc && swiftLoc.endLine >= swiftLoc.startLine).toBe(true);

    // Step 15-16: Change shared text -> both update; change Android-only background -> iOS Swift files remain bit-identical!
    const textUpdated: AppSchema = {
      ...shoppingApp,
      screens: shoppingApp.screens.map((s) =>
        s.id === "scr_home"
          ? {
              ...s,
              components: s.components.map((c) =>
                c.id === "btn_add_cart" ? writeProps(c, "shared", { text: "Add Product" }) : c,
              ),
            }
          : s,
      ),
    };
    const compiledText = compileNativeProject(textUpdated, opts);
    expect(compiledText.files.find((f) => f.path.endsWith("HomeScreen.kt"))?.content).toContain("Add Product");
    expect(compiledText.files.find((f) => f.path.endsWith("HomeView.swift"))?.content).toContain("Add Product");

    const androidColorOnly: AppSchema = {
      ...textUpdated,
      screens: textUpdated.screens.map((s) =>
        s.id === "scr_home"
          ? {
              ...s,
              components: s.components.map((c) =>
                c.id === "btn_add_cart" ? writeProps(c, "android", { background: "#059669" }) : c,
              ),
            }
          : s,
      ),
    };
    const compiledAndroidOnly = compileNativeProject(androidColorOnly, opts);
    const swiftBefore = compiledText.files.filter((f) => f.platform === "ios").map((f) => f.content);
    const swiftAfter = compiledAndroidOnly.files.filter((f) => f.platform === "ios").map((f) => f.content);
    expect(swiftAfter).toEqual(swiftBefore);

    // Step 17-18: Export Android, iOS, and Combined ZIP packages cleanly
    const androidZip = buildNativeExportArchive(androidColorOnly, { ...opts, target: "android" });
    const iosZip = buildNativeExportArchive(androidColorOnly, { ...opts, target: "ios" });
    const combinedZip = buildNativeExportArchive(androidColorOnly, opts);
    expect(androidZip.blob.size).toBeGreaterThan(500);
    expect(iosZip.blob.size).toBeGreaterThan(500);
    expect(combinedZip.filePaths.some((p) => p.endsWith("generation-manifest.json"))).toBe(true);
    expect(combinedZip.filePaths.some((p) => p.includes("CustomExtensions.kt"))).toBe(true);
    expect(combinedZip.filePaths.some((p) => p.includes("CustomExtensions.swift"))).toBe(true);

    // Step 23: Determinism check
    const compiledRepeat = compileNativeProject(androidColorOnly, opts);
    expect(compiledRepeat.files.map((f) => f.content)).toEqual(compiledAndroidOnly.files.map((f) => f.content));
  });

  it("compiles a 120-component multi-screen schema quickly without blocking", () => {
    const big = blankApp("Scale Benchmark App", "#7C3AED", "light");
    for (let i = 0; i < 120; i++) {
      big.screens[0]!.components.push({
        id: `cmp_${i}`,
        type: i % 2 === 0 ? "text" : "button",
        name: `Item ${i}`,
        parentId: null,
        locked: false,
        props: { x: 16, y: 80 + i * 24, w: 300, h: 48, text: `Label ${i}` },
        overrides: {},
        actions: {},
        binding: null,
      });
    }
    const res = compileNativeProject(big, {
      target: "both",
      applicationName: "Scale Benchmark App",
      packageName: "com.lostgit.bench",
      bundleId: "com.lostgit.bench",
    });
    expect(res.success).toBe(true);
    expect(res.durationMs).toBeLessThan(2000);
  });
});
