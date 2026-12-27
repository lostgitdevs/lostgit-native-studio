import { describe, expect, it } from "vitest";
import { seedProjects } from "@/data/projects";
import { resolveProps } from "@/features/editor/ops";
import {
  buildComponentTree,
  deleteSubtree,
  duplicateSubtree,
  flattenTree,
  groupComponents,
  reparentComponent,
  ungroupComponent,
} from "@/features/editor/tree";
import { createProjectZipBlob, parseImportedProjectJson, serializeProjectJson } from "@/features/portability";
import { createRuntimeState, evaluateBinding, executeComponentAction } from "@/features/prototype/runtime";
import { validateAppSchema, validateProjectExport } from "@/schemas/appSchema";
import { useEditorStore } from "@/stores/editor-store";

describe("Phase 04 Visual Editor Engine", () => {
  const atelier = structuredClone(seedProjects[0]!);

  it("validates AppSchema and project export bundles with Zod", () => {
    const valid = validateAppSchema(atelier.app);
    expect(valid.ok).toBe(true);

    const invalid = validateAppSchema({ schemaVersion: 99, screens: [] });
    expect(invalid.ok).toBe(false);

    const wrapped = validateProjectExport({
      format: "lostgit-studio-project",
      exportedAt: new Date().toISOString(),
      project: {
        name: atelier.name,
        appName: atelier.appName,
        description: atelier.description,
        packageName: atelier.packageName,
        bundleId: atelier.bundleId,
        platforms: atelier.platforms,
        backend: atelier.backend,
        aiProvider: atelier.aiProvider,
      },
      app: atelier.app,
    });
    expect(wrapped.ok).toBe(true);
  });

  it("builds nested trees, reparents safely, groups, ungroups, duplicates, and deletes subtrees", () => {
    const home = atelier.app.screens[0]!;
    const card = home.components.find((c) => c.type === "card")!;
    const title = home.components.find((c) => c.type === "heading")!;
    const subtitle = home.components.find((c) => c.type === "text")!;

    let next = reparentComponent(home.components, title.id, card.id);
    // Reject self-parenting or cycles
    expect(reparentComponent(next, card.id, title.id)).toEqual(next);

    const tree = buildComponentTree(next);
    const flat = flattenTree(tree);
    const nestedTitle = flat.find((n) => n.component.id === title.id);
    expect(nestedTitle?.depth).toBe(1);

    const grouped = groupComponents(next, [title.id, subtitle.id]);
    expect(grouped.groupId).toBeTruthy();
    next = grouped.next;

    const dup = duplicateSubtree(next, grouped.groupId!);
    expect(dup.newRootId).toBeTruthy();
    expect(dup.next.length).toBeGreaterThan(next.length);

    const ungrouped = ungroupComponent(next, grouped.groupId!);
    expect(ungrouped.some((c) => c.id === grouped.groupId)).toBe(false);

    const removed = deleteSubtree(dup.next, dup.newRootId!);
    expect(removed.some((c) => c.id === dup.newRootId)).toBe(false);
  });

  it("records named Immer patches, collapses transactions, and isolates Android/iOS overrides", () => {
    const store = useEditorStore.getState();
    store.loadProject(atelier.id, structuredClone(atelier.app));

    const added = store.addComponent("button", { x: 24, y: 400 });
    expect(added).toBeTruthy();
    expect(useEditorStore.getState().past.length).toBe(1);

    // Edit in Shared -> applies to both platforms
    store.setEditScope("shared");
    store.updateComponentProps(added!.id, { text: "Shop Now", background: "#112233" });

    // Edit Android only -> does not leak to iOS
    store.setEditScope("android");
    store.updateComponentProps(added!.id, { radius: 8, background: "#0F766E" });

    // Edit iOS only -> does not leak to Android
    store.setEditScope("ios");
    store.updateComponentProps(added!.id, { radius: 24, text: "Buy on iOS" });

    const currentBtn = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === useEditorStore.getState().activeScreenId)!
      .components.find((c) => c.id === added!.id)!;

    expect(resolveProps(currentBtn, "android").radius).toBe(8);
    expect(resolveProps(currentBtn, "android").background).toBe("#0F766E");
    expect(resolveProps(currentBtn, "android").text).toBe("Shop Now");

    expect(resolveProps(currentBtn, "ios").radius).toBe(24);
    expect(resolveProps(currentBtn, "ios").background).toBe("#112233");
    expect(resolveProps(currentBtn, "ios").text).toBe("Buy on iOS");

    // Drag transaction in Shared scope batches multiple intermediate coordinate updates into 1 undo entry
    store.setEditScope("shared");
    const pastBeforeTx = useEditorStore.getState().past.length;
    store.beginTransaction("Move Shop Now button");
    store.updateComponentProps(added!.id, { x: 40, y: 410 }, false);
    store.updateComponentProps(added!.id, { x: 64, y: 424 }, false);
    store.commitTransaction();
    expect(useEditorStore.getState().past.length).toBe(pastBeforeTx + 1);
    expect(useEditorStore.getState().past.at(-1)?.label).toBe("Move Shop Now button");

    // Undo and Redo restore exact positions
    store.undo();
    const afterUndo = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === useEditorStore.getState().activeScreenId)!
      .components.find((c) => c.id === added!.id)!;
    expect(afterUndo.props.x).toBe(24);

    store.redo();
    const afterRedo = useEditorStore
      .getState()
      .app!.screens.find((s) => s.id === useEditorStore.getState().activeScreenId)!
      .components.find((c) => c.id === added!.id)!;
    expect(afterRedo.props.x).toBe(64);
  });

  it("round-trips validated JSON exports and generates project ZIP blobs", () => {
    const json = serializeProjectJson(atelier);
    const imported = parseImportedProjectJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.app.name).toBe(atelier.app.name);
      expect(imported.app.screens.length).toBe(atelier.app.screens.length);
    }

    const zipBlob = createProjectZipBlob(atelier);
    expect(zipBlob).toBeInstanceOf(Blob);
    expect(zipBlob.size).toBeGreaterThan(200);
  });

  it("executes the Shopping Application Acceptance Scenario (Home -> Details -> Cart increment -> Checkout -> Confirmed -> Back)", () => {
    let runtime = createRuntimeState(atelier.app);
    expect(runtime.currentScreenId).toBe("prj_atelier_home");
    expect(runtime.variables.cartCount).toBe("2");

    const homeScreen = atelier.app.screens.find((s) => s.id === runtime.currentScreenId)!;
    const heroBtn = homeScreen.components.find((c) => c.name === "Hero action")!;
    runtime = executeComponentAction(runtime, heroBtn.actions.onClick!);
    expect(runtime.currentScreenId).toBe("prj_atelier_detail");

    const detailScreen = atelier.app.screens.find((s) => s.id === runtime.currentScreenId)!;
    const addToBagBtn = detailScreen.components.find((c) => c.name === "Add to bag")!;
    runtime = executeComponentAction(runtime, addToBagBtn.actions.onClick!);
    expect(runtime.variables.cartCount).toBe("3");

    const cartCountLabel = detailScreen.components.find((c) => c.name === "Cart count")!;
    expect(evaluateBinding(cartCountLabel, runtime.variables, cartCountLabel.props.text)).toBe("3");

    const checkoutBtn = detailScreen.components.find((c) => c.name === "Checkout")!;
    runtime = executeComponentAction(runtime, checkoutBtn.actions.onClick!);
    expect(runtime.currentScreenId).toBe("prj_atelier_checkout");

    const checkoutScreen = atelier.app.screens.find((s) => s.id === runtime.currentScreenId)!;
    const placeOrderBtn = checkoutScreen.components.find((c) => c.name === "Place order")!;
    runtime = executeComponentAction(runtime, placeOrderBtn.actions.onClick!);
    expect(runtime.currentScreenId).toBe("prj_atelier_confirmed");

    runtime = executeComponentAction(runtime, { type: "goBack" });
    expect(runtime.currentScreenId).toBe("prj_atelier_checkout");
  });
});
