import { describe, expect, it } from "vitest";
import { blankApp } from "@/data/apps";
import { classifyIntent, routeModel } from "@/features/ai/agents/intentAndRouter";
import { buildDeterministicProposal, generateApplicationPlan } from "@/features/ai/agents/plannerAndGenerator";
import { runApplicationReview } from "@/features/ai/agents/reviewAgent";
import { buildScreenshotReconstructionProposal, interpretKonvaShapes } from "@/features/ai/agents/sketchAndVision";
import { buildAIContext, computeLocalDocumentDigest, redactSensitiveText } from "@/features/ai/engine/contextSerializer";
import { repairProposalOperations, simulateProposal } from "@/features/ai/engine/proposalApplier";
import { validateAIProposal } from "@/features/ai/engine/proposalSchema";
import { resolveProps } from "@/features/editor/ops";
import { createRuntimeState, executeComponentAction } from "@/features/prototype/runtime";
import { useEditorStore } from "@/stores/editor-store";

describe("Phase 06 Advanced AI Application Development Agents", () => {
  it("redacts secrets in scoped context and enforces proposal schema boundaries", () => {
    expect(redactSensitiveText("key sk-1234567890abcdef and sb_secret_abc123xyz")).toBe(
      "key [REDACTED_SECRET] and [REDACTED_SECRET]",
    );

    const invalidType = validateAIProposal({
      id: "p1",
      schemaVersion: 1,
      projectId: "prj_1",
      baseRevision: 1,
      baseLocalRevision: "loc_1",
      title: "Bad op",
      summary: "Bad",
      intent: "modify_component",
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: true,
      operations: [{ type: "EXEC_SHELL", cmd: "rm -rf /" }],
    });
    expect(invalidType.ok).toBe(false);

    const repaired = repairProposalOperations([
      {
        type: "INSERT_COMPONENT",
        temporaryId: "tmp_1",
        screenId: "scr_1",
        componentType: "unknown_widget" as never,
        name: "Repaired",
        props: { x: 999, y: -200, w: 9999, h: 4 },
      },
    ]);
    expect(repaired[0]?.type).toBe("INSERT_COMPONENT");
    if (repaired[0]?.type === "INSERT_COMPONENT") {
      expect(repaired[0].componentType).toBe("container");
      expect(repaired[0].props.w).toBe(360);
      expect(repaired[0].props.h).toBe(16);
    }
  });

  it("routes intents deterministically without paid API keys configured", () => {
    const intent = classifyIntent("Review this application for accessibility issues");
    expect(intent).toBe("review_and_accessibility");
    const route = routeModel({ intent, mode: "auto", availableProviders: [] });
    expect(route.providerId).toBe("test-fixture");
    expect(route.deterministicFastPath).toBe(true);
  });

  it("executes full shopping app generation, manual edit preservation, Android/iOS overrides, logic, undo/redo, and stale detection", () => {
    const initial = blankApp("LostGit AI Shopping App", "#8B5CF6", "dark");
    const store = useEditorStore.getState();
    store.loadProject("prj_ai_shop", structuredClone(initial));

    // Step 5-7: Generate structured plan & approve
    const prompt =
      "Create a premium shopping application for Android and iOS with a dark blue theme, product cards, product details, shopping cart, checkout and profile.";
    const ctx1 = buildAIContext({
      projectId: "prj_ai_shop",
      app: useEditorStore.getState().app!,
      baseRevision: 1,
      baseLocalRevision: computeLocalDocumentDigest(useEditorStore.getState().app!),
      activeScreenId: "screen_home",
      selectedIds: [],
      memory: [],
      prompt,
    });
    const plan = generateApplicationPlan(prompt, ctx1);
    expect(plan.screens.some((s) => s.name === "Product Details")).toBe(true);
    expect(plan.screens.some((s) => s.name === "Shopping Cart")).toBe(true);
    expect(plan.palette.mode).toBe("dark");

    // Step 8-11: Generate validated multi-screen shopping app proposal & apply as transaction
    const genProposal = buildDeterministicProposal({
      prompt,
      intent: "generate_application",
      ctx: ctx1,
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: true,
      plan: { ...plan, approved: true },
    });
    const simGen = simulateProposal(useEditorStore.getState().app!, genProposal);
    expect(simGen.ok).toBe(true);
    expect(simGen.diff?.addedScreens.length).toBeGreaterThanOrEqual(4);
    store.replaceApp(simGen.nextApp!, `AI: ${genProposal.title}`);

    // Step 12-14: Edit a button label manually, then ask AI to make it green & rounded -> label preserved!
    const detailsScreen = useEditorStore.getState().app!.screens.find((s) => s.name === "Product Details")!;
    const addToCartBtn = detailsScreen.components.find((c) => c.name === "Add to Cart")!;
    store.setActiveScreen(detailsScreen.id);
    store.updateComponentProps(addToCartBtn.id, { text: "Add to My Bag" });

    const ctx2 = buildAIContext({
      projectId: "prj_ai_shop",
      app: useEditorStore.getState().app!,
      baseRevision: 1,
      baseLocalRevision: computeLocalDocumentDigest(useEditorStore.getState().app!),
      activeScreenId: detailsScreen.id,
      selectedIds: [addToCartBtn.id],
      memory: [],
      prompt: "Make this button green and increase its corner radius",
    });
    const styleProp = buildDeterministicProposal({
      prompt: "Make this button green and increase its corner radius",
      intent: "modify_component",
      ctx: ctx2,
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: true,
    });
    const simStyle = simulateProposal(useEditorStore.getState().app!, styleProp);
    expect(simStyle.ok).toBe(true);
    store.replaceApp(simStyle.nextApp!, `AI: ${styleProp.title}`);

    const updatedBtn = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === detailsScreen.id)!
      .components.find((c) => c.id === addToCartBtn.id)!;
    expect(updatedBtn.props.text).toBe("Add to My Bag");
    expect(updatedBtn.props.background).toBe("#16A34A");
    expect(updatedBtn.props.radius).toBe(20);

    // Step 15-16: Platform-specific overrides (Android radius 12 vs iOS radius 24)
    const platProp = buildDeterministicProposal({
      prompt: "Set Android button radius to 12 and iOS button radius to 24",
      intent: "platform_customization",
      ctx: {
        ...ctx2,
        baseLocalRevision: computeLocalDocumentDigest(useEditorStore.getState().app!),
      },
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: true,
    });
    const simPlat = simulateProposal(useEditorStore.getState().app!, platProp);
    store.replaceApp(simPlat.nextApp!, `AI: ${platProp.title}`);

    const platBtn = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === detailsScreen.id)!
      .components.find((c) => c.id === addToCartBtn.id)!;
    expect(resolveProps(platBtn, "android").radius).toBe(12);
    expect(resolveProps(platBtn, "ios").radius).toBe(24);

    // Step 17-18: Verify cartCount increments in Phase 04 Prototype Runtime
    let rt = createRuntimeState(useEditorStore.getState().app!);
    expect(rt.variables.cartCount).toBe("0");
    rt = executeComponentAction(rt, platBtn.actions.onClick!);
    expect(rt.variables.cartCount).toBe("1");

    // Step 22: Small change + Undo & Redo preserve full integrity
    const tweakProp = buildDeterministicProposal({
      prompt: "Set Android button radius to 16 and iOS button radius to 28",
      intent: "platform_customization",
      ctx: {
        ...ctx2,
        baseLocalRevision: computeLocalDocumentDigest(useEditorStore.getState().app!),
      },
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: true,
    });
    const simTweak = simulateProposal(useEditorStore.getState().app!, tweakProp);
    store.replaceApp(simTweak.nextApp!, `AI: ${tweakProp.title}`);
    expect(
      resolveProps(
        useEditorStore
          .getState()
          .app!.screens.find((s) => s.id === detailsScreen.id)!
          .components.find((c) => c.id === addToCartBtn.id)!,
        "ios",
      ).radius,
    ).toBe(28);

    store.undo();
    const afterUndoBtn = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === detailsScreen.id)!
      .components.find((c) => c.id === addToCartBtn.id)!;
    expect(resolveProps(afterUndoBtn, "ios").radius).toBe(24);
    store.redo();
    const afterRedoBtn = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === detailsScreen.id)!
      .components.find((c) => c.id === addToCartBtn.id)!;
    expect(resolveProps(afterRedoBtn, "ios").radius).toBe(28);

    // Step 23: Stale proposal detection if user edits manually before accepting
    store.updateComponentProps(addToCartBtn.id, { text: "Manual Concurrent Edit" });
    const staleCheck = simulateProposal(useEditorStore.getState().app!, platProp);
    expect(staleCheck.diff?.isStale).toBe(true);
  });

  it("converts Konva sketches, reconstructs screenshots, and detects accessibility issues with actionable fixes", () => {
    const app = blankApp("Sketch & Vision App", "#2563EB", "dark");
    app.screens[0]!.components.push({
      id: "tiny_btn",
      type: "button",
      name: "Tiny CTA",
      parentId: null,
      locked: false,
      props: { x: 20, y: 300, w: 120, h: 28, text: "Go", background: "#2563EB", color: "#1E40AF" },
      overrides: {},
      actions: {},
      binding: null,
    });

    const ctx = buildAIContext({
      projectId: "prj_vision",
      app,
      baseRevision: 1,
      baseLocalRevision: computeLocalDocumentDigest(app),
      activeScreenId: app.initialScreenId,
      selectedIds: [],
      memory: [],
      prompt: "Convert sketch",
    });

    // Sketch-to-App
    const { proposal: skProp, elements } = interpretKonvaShapes(
      [
        { id: "s1", kind: "circle", x: 520, y: 90, w: 50, h: 50, color: "#8B5CF6" },
        { id: "s2", kind: "rect", x: 180, y: 180, w: 320, h: 52, color: "#60A5FA" },
        { id: "s3", kind: "rect", x: 180, y: 300, w: 320, h: 54, color: "#22C55E" },
        { id: "s4", kind: "text", x: 280, y: 318, text: "Login", color: "#FFFFFF" },
      ],
      ctx,
      "Drawn Auth Screen",
    );
    expect(elements.some((e) => e.inferredType === "button" && e.label === "Login")).toBe(true);
    expect(elements.some((e) => e.inferredType === "image")).toBe(true);
    const simSketch = simulateProposal(app, skProp);
    expect(simSketch.ok).toBe(true);
    expect(simSketch.diff?.addedScreens).toContain("Drawn Auth Screen");

    // Screenshot Reconstruction
    const shotProp = buildScreenshotReconstructionProposal({ filename: "checkout-ref.png", ctx });
    const simShot = simulateProposal(app, shotProp);
    expect(simShot.ok).toBe(true);
    expect(shotProp.requiredAssets.length).toBeGreaterThan(0);

    // Accessibility & Contrast Review
    const findings = runApplicationReview("prj_vision", app);
    const touchFinding = findings.find((f) => f.componentId === "tiny_btn" && f.category === "accessibility");
    expect(touchFinding).toBeTruthy();
    expect(touchFinding?.fixProposal).toBeTruthy();
    const fixedSim = simulateProposal(app, touchFinding!.fixProposal!);
    expect(fixedSim.ok).toBe(true);
  });
});
