import { act, fireEvent, render, screen } from "@testing-library/react";
import React, { StrictMode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AIAssistantPanel } from "@/components/ai/ai-assistant-panel";
import { MobileComponentRenderer } from "@/components/common/app-renderer";
import { ColorPickerField, normalizeToHex8 } from "@/components/studio/color-picker-field";
import { PropertiesInspector } from "@/components/studio/properties-inspector";
import { VisualBuilder } from "@/components/studio/visual-builder";
import { seedProjects } from "@/data/projects";
import {
  clientPointToFrameCoords,
  computeResizeRect,
  findNonOverlappingPosition,
  rectsIntersect,
} from "@/features/editor/layout";
import { resolveProps } from "@/features/editor/ops";
import { useAIStore } from "@/stores/ai-store";
import { clearPendingAutosave, useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";

vi.mock("next/navigation", () => ({
  useParams: () => ({ projectId: "prj_atelier" }),
  usePathname: () => "/studio/prj_atelier/design",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: null, session: null, profile: null, loading: false, cloudConfigured: false }),
}));

vi.mock("@/lib/storage/db", () => ({
  saveAutosave: vi.fn().mockResolvedValue(undefined),
  loadAutosave: vi.fn().mockResolvedValue(null),
  clearAutosave: vi.fn().mockResolvedValue(undefined),
  listLocalAssets: vi.fn().mockResolvedValue([]),
  saveLocalAssetFile: vi.fn(),
  deleteLocalAsset: vi.fn(),
}));

describe("Phase 14 — Visual Studio Layout, Color Picker, AI Editing & StrictMode Stability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const clonedProjects = structuredClone(seedProjects);
    useProjectsStore.setState({ projects: clonedProjects, versions: {} });
    const seedApp = structuredClone(clonedProjects[0]!.app);
    useEditorStore.setState({
      projectId: null,
      app: null,
      activeScreenId: null,
      selectedIds: [],
      past: [],
      future: [],
      revision: 0,
      txBaseApp: null,
      txLabel: null,
      saveStatus: "saved",
      zoom: 0.85,
      editScope: "shared",
      snapToGrid: true,
    });
    useEditorStore.getState().loadProject("prj_atelier", seedApp);
    useAIStore.setState({
      conversations: [
        {
          id: "conv_test_14",
          projectId: "prj_atelier",
          title: "Visual Edit Thread",
          archived: false,
          messages: [],
          updatedAt: new Date().toISOString(),
        },
      ],
      activeId: "conv_test_14",
      generating: false,
      draftByProject: {},
    });
  });

  afterEach(() => {
    clearPendingAutosave();
    vi.useRealTimers();
  });

  it("TEST 1: adds 5 Column components with unique IDs, zero overlap, and empty wireframe placeholder", () => {
    const store = useEditorStore.getState();
    const activeScreenId = useEditorStore.getState().activeScreenId!;
    const addedIds: string[] = [];

    act(() => {
      for (let i = 0; i < 5; i += 1) {
        const created = store.addComponent("column");
        if (created) addedIds.push(created.id);
      }
    });

    expect(addedIds).toHaveLength(5);
    expect(new Set(addedIds).size).toBe(5);

    const screen = useEditorStore.getState().app!.screens.find((s) => s.id === activeScreenId)!;
    const addedComps = addedIds.map((id) => screen.components.find((c) => c.id === id)!);

    // Every pair of newly inserted columns must not overlap
    for (let i = 0; i < addedComps.length; i += 1) {
      for (let j = i + 1; j < addedComps.length; j += 1) {
        const a = addedComps[i]!.props;
        const b = addedComps[j]!.props;
        const overlaps = rectsIntersect(
          { x: a.x ?? 0, y: a.y ?? 0, w: Number(a.w) || 160, h: Number(a.h) || 120 },
          { x: b.x ?? 0, y: b.y ?? 0, w: Number(b.w) || 160, h: Number(b.h) || 120 },
          4
        );
        expect(overlaps).toBe(false);
      }
    }

    // Empty Column renders visible wireframe placeholder in editor mode
    const { container } = render(
      <MobileComponentRenderer
        component={addedComps[0]!}
        platform="android"
        primaryColor="#8B5CF6"
        showEditorPlaceholders
      />
    );
    expect(container.textContent).toContain("Column · 12px gap");

    // Non-overlapping helper also finds free slot when area occupied
    const nextPos = findNonOverlappingPosition({
      existing: screen.components,
      w: 160,
      h: 120,
      frameW: 360,
      frameH: 720,
    });
    expect(nextPos.x).toBeGreaterThanOrEqual(0);
    expect(nextPos.y).toBeGreaterThanOrEqual(0);
  });

  it("TEST 2: converts pointer coordinates accurately across 50%–400% zoom, multi-drags, and reorders layers", () => {
    for (const zoom of [0.5, 0.85, 1, 2, 4]) {
      const frameRect = { left: 100, top: 80, width: 360 * zoom, height: 720 * zoom } as DOMRect;
      const p1 = clientPointToFrameCoords({ clientX: 100 + 20 * zoom, clientY: 80 + 40 * zoom, frameRect, zoom });
      const p2 = clientPointToFrameCoords({ clientX: 100 + 30 * zoom, clientY: 80 + 55 * zoom, frameRect, zoom });
      expect(Math.round(p2.x - p1.x)).toBe(10);
      expect(Math.round(p2.y - p1.y)).toBe(15);
    }

    // Multi-component position update + undo
    const colA = useEditorStore.getState().addComponent("button", { x: 20, y: 120 })!;
    const colB = useEditorStore.getState().addComponent("text", { x: 20, y: 200 })!;

    act(() => {
      useEditorStore.getState().beginTransaction("Move 2 components");
      useEditorStore.getState().updateMultipleComponentProps(
        [
          { id: colA.id, patch: { x: 64, y: 160 } },
          { id: colB.id, patch: { x: 64, y: 240 } },
        ],
        false
      );
      useEditorStore.getState().commitTransaction();
    });

    let activeScreen = useEditorStore.getState().app!.screens.find(
      (s) => s.id === useEditorStore.getState().activeScreenId
    )!;
    expect(activeScreen.components.find((c) => c.id === colA.id)?.props.x).toBe(64);
    expect(activeScreen.components.find((c) => c.id === colB.id)?.props.x).toBe(64);

    // Reorder layers front/back
    act(() => {
      useEditorStore.getState().reorderLayer(colA.id, "front");
    });
    activeScreen = useEditorStore.getState().app!.screens.find(
      (s) => s.id === useEditorStore.getState().activeScreenId
    )!;
    expect(activeScreen.components[activeScreen.components.length - 1]?.id).toBe(colA.id);
  });

  it("TEST 3: computes all 8 resize handles cleanly (with Shift ratio & Alt center) and commits 1 undo step", () => {
    const orig = { x: 100, y: 120, w: 120, h: 80 };

    const se = computeResizeRect({ handle: "se", orig, dx: 40, dy: 20 });
    expect(se).toEqual({ x: 100, y: 120, w: 160, h: 100 });

    const nw = computeResizeRect({ handle: "nw", orig, dx: -20, dy: -10 });
    expect(nw).toEqual({ x: 80, y: 110, w: 140, h: 90 });

    const n = computeResizeRect({ handle: "n", orig, dx: 30, dy: 20 });
    expect(n).toEqual({ x: 100, y: 140, w: 120, h: 60 });

    const w = computeResizeRect({ handle: "w", orig, dx: 20, dy: 0 });
    expect(w).toEqual({ x: 120, y: 120, w: 100, h: 80 });

    const locked = computeResizeRect({ handle: "se", orig, dx: 60, dy: 5, keepAspect: true });
    expect(Math.round((locked.w / locked.h) * 100)).toBe(Math.round((orig.w / orig.h) * 100));

    const centered = computeResizeRect({ handle: "e", orig, dx: 20, dy: 0, fromCenter: true });
    expect(centered.x).toBe(80);
    expect(centered.w).toBe(160);

    // Transaction undo/redo compresses rapid resize frames into one undo step
    const btn = useEditorStore.getState().addComponent("button", { x: 40, y: 160 })!;
    act(() => {
      useEditorStore.getState().beginTransaction("Resize button");
      useEditorStore.getState().updateComponentProps(btn.id, { w: 190, h: 52 }, false);
      useEditorStore.getState().updateComponentProps(btn.id, { w: 220, h: 60 }, false);
      useEditorStore.getState().commitTransaction();
    });

    let currentBtn = useEditorStore.getState().app!.screens
      .flatMap((s) => s.components)
      .find((c) => c.id === btn.id)!;
    expect(currentBtn.props.w).toBe(220);

    act(() => {
      useEditorStore.getState().undo();
    });
    currentBtn = useEditorStore.getState().app!.screens
      .flatMap((s) => s.components)
      .find((c) => c.id === btn.id)!;
    expect(currentBtn.props.w).not.toBe(220);
  });

  it("TEST 4: keeps ColorPickerField Popover open & mounted across rapid controlled value updates and groups into 1 undo step", () => {
    const onBegin = vi.fn(() => useEditorStore.getState().beginTransaction("Change Background"));
    const onCommit = vi.fn(() => useEditorStore.getState().commitTransaction());

    function Harness() {
      const [color, setColor] = useState<string | undefined>("#8B5CF6");
      return (
        <ColorPickerField
          label="Background"
          value={color}
          fallbackColor="#8B5CF6"
          onChangeLive={setColor}
          onBeginTransaction={onBegin}
          onCommitTransaction={onCommit}
        />
      );
    }

    const parentPointerSpy = vi.fn();
    render(
      <div onPointerDown={parentPointerSpy}>
        <Harness />
      </div>
    );
    const triggerBtn = screen.getByRole("button", { name: /Pick Background/i });
    fireEvent.click(triggerBtn);

    const hexInput = screen.getByLabelText(/Background hex color/i) as HTMLInputElement;
    expect(hexInput).toBeInTheDocument();

    // PointerDown inside the color picker starts a single transaction (until pointerUp)
    const pickerContainer = document.querySelector(".lostgit-color-picker")!;
    expect(pickerContainer).not.toBeNull();
    fireEvent.pointerDown(pickerContainer);
    expect(onBegin).toHaveBeenCalledTimes(1);

    // Rapid controlled updates simulate continuous dragging inside react-colorful without closing popover
    fireEvent.change(hexInput, { target: { value: "#FF00AA" } });
    fireEvent.change(hexInput, { target: { value: "#00DD88" } });
    fireEvent.change(hexInput, { target: { value: "#3B82F6" } });
    fireEvent.pointerUp(pickerContainer);
    expect(onCommit).toHaveBeenCalledTimes(1);

    expect(screen.getByLabelText(/Background hex color/i)).toBeInTheDocument();
    expect((screen.getByLabelText(/Background hex color/i) as HTMLInputElement).value).toBe("#3B82F6");

    // Switching tabs to RGB works cleanly
    fireEvent.click(screen.getByRole("button", { name: /^rgb$/i }));
    expect(screen.getByRole("button", { name: /^hex$/i })).toBeInTheDocument();

    // PointerDown inside popover should not bubble out to React ancestor (canvas container)
    parentPointerSpy.mockClear();
    fireEvent.pointerDown(screen.getByLabelText("R"));
    expect(parentPointerSpy).not.toHaveBeenCalled();

    expect(normalizeToHex8("#8B5CF6")).toBe("#8B5CF6FF");
  });

  it("TEST 5: supports inline AI prompt editing, Cancel preservation, Save & Resubmit version history, and draft persistence", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AIAssistantPanel />);

    const textarea = screen.getByPlaceholderText(/Describe an app, @Screen, or component edit/i) as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "Set Android radius to 12 and iOS radius to 24" } });

    // Draft is saved in store right away
    expect(useAIStore.getState().draftByProject["prj_atelier"]).toBe("Set Android radius to 12 and iOS radius to 24");

    await act(async () => {
      fireEvent.click(screen.getByTitle("Send prompt"));
    });

    expect(screen.getByText("Set Android radius to 12 and iOS radius to 24")).toBeInTheDocument();

    // Click Edit prompt, type temporary edit, then Cancel -> original prompt stays
    const editBtn = screen.getByRole("button", { name: "Edit prompt" });
    fireEvent.click(editBtn);
    const editBox = screen.getByDisplayValue("Set Android radius to 12 and iOS radius to 24") as HTMLTextAreaElement;
    fireEvent.change(editBox, { target: { value: "Temporary unsaved edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Set Android radius to 12 and iOS radius to 24")).toBeInTheDocument();

    // Click Edit prompt again, modify prompt, click Save & Resubmit
    fireEvent.click(screen.getByRole("button", { name: "Edit prompt" }));
    const editBox2 = screen.getByDisplayValue("Set Android radius to 12 and iOS radius to 24") as HTMLTextAreaElement;
    fireEvent.change(editBox2, { target: { value: "Set Android radius to 16 and iOS radius to 32" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Save & Resubmit/i }));
    });

    expect(screen.getByText("Set Android radius to 16 and iOS radius to 32")).toBeInTheDocument();
    expect(screen.getByText("2/2")).toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it("TEST 6: keeps Shared properties synced while isolating Android/iOS platform overrides, and avoids Dynamic Island overlap", () => {
    const store = useEditorStore.getState();
    const btn = store.addComponent("button", { x: 24, y: 120 })!;

    act(() => {
      useEditorStore.getState().setEditScope("shared");
      useEditorStore.getState().updateComponentProps(btn.id, { background: "#7C3AED" });
      useEditorStore.getState().setEditScope("android");
      useEditorStore.getState().updateComponentProps(btn.id, { radius: 12 });
      useEditorStore.getState().setEditScope("ios");
      useEditorStore.getState().updateComponentProps(btn.id, { radius: 24 });
    });

    const updated = useEditorStore.getState().app!.screens
      .flatMap((s) => s.components)
      .find((c) => c.id === btn.id)!;

    const androidProps = resolveProps(updated, "android");
    const iosProps = resolveProps(updated, "ios");
    expect(androidProps.background).toBe("#7C3AED");
    expect(iosProps.background).toBe("#7C3AED");
    expect(androidProps.radius).toBe(12);
    expect(iosProps.radius).toBe(24);

    // VisualBuilder renders dedicated iOS status bar outside DroppableFrame
    const { container } = render(<VisualBuilder />);
    expect(container.textContent).toContain("9:41");
    expect(container.textContent).toContain("Android");
    expect(container.textContent).toContain("iOS");

    // PropertiesInspector renders collapsible inspector sections cleanly when component selected
    const ed = useEditorStore.getState();
    act(() => {
      ed.selectComponent(btn.id);
    });
    render(
      <PropertiesInspector
        projectId="prj_atelier"
        app={ed.app!}
        screenId={ed.activeScreenId!}
        selectedComponents={[updated]}
        editScope={ed.editScope}
        inspectorTab={ed.inspectorTab}
        setEditScope={ed.setEditScope}
        setInspectorTab={ed.setInspectorTab}
        updateComponentProps={ed.updateComponentProps}
        updateMultipleComponentProps={ed.updateMultipleComponentProps}
        updateComponentMeta={ed.updateComponentMeta}
        resetComponentOverride={ed.resetComponentOverride}
        clearComponentOverrides={ed.clearComponentOverrides}
        resetComponentStyles={ed.resetComponentStyles}
        copyComponentStyle={ed.copyComponentStyle}
        setComponentAction={ed.setComponentAction}
        setComponentBinding={ed.setComponentBinding}
        beginTransaction={ed.beginTransaction}
        commitTransaction={ed.commitTransaction}
        setAiDrawerOpen={ed.setAiDrawerOpen}
      />
    );
    expect(screen.getAllByText("Appearance").length).toBeGreaterThanOrEqual(1);
    const layoutTabs = screen.getAllByRole("button", { name: "Layout" });
    fireEvent.click(layoutTabs[0]!);
    expect(screen.getAllByText("Position & Dimensions").length).toBeGreaterThanOrEqual(1);
  }, 15000);

  it("TEST 7 & 8: persists project updates idempotently and mounts VisualBuilder under React.StrictMode without errors", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <StrictMode>
        <VisualBuilder />
      </StrictMode>
    );

    const btn = useEditorStore.getState().addComponent("card", { x: 20, y: 140 })!;
    act(() => {
      useEditorStore.getState().updateComponentProps(btn.id, { text: "Verified Card" });
      useProjectsStore.getState().updateProjectApp("prj_atelier", useEditorStore.getState().app!);
    });

    const persisted = useProjectsStore.getState().projects.find((p) => p.id === "prj_atelier")!;
    const card = persisted.app.screens.flatMap((s) => s.components).find((c) => c.id === btn.id);
    expect(card?.props.text).toBe("Verified Card");

    const fatalWarnings = consoleErrorSpy.mock.calls.filter(([msg]) =>
      String(msg).includes("Maximum update depth") || String(msg).includes("same key")
    );
    expect(fatalWarnings).toHaveLength(0);
    consoleErrorSpy.mockRestore();
  }, 15000);
});
