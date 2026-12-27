import { afterEach, describe, expect, it, vi } from "vitest";
import { seedProjects } from "@/data/projects";
import { clearPendingAutosave, useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";
import { useThemeStore } from "@/stores/theme-store";

describe("Phase 13.1 — Zustand Store Stability & Idempotency", () => {
  afterEach(() => {
    clearPendingAutosave();
    vi.useRealTimers();
    useProjectsStore.setState({ projects: structuredClone(seedProjects), versions: {} });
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
    });
  });

  it("returns unchanged Zustand state and preserves updatedAt & references for identical updateProjectApp calls", () => {
    const initialState = useProjectsStore.getState();
    const target = initialState.projects[0]!;
    const unchanged = initialState.projects[1]!;
    const notifySpy = vi.fn();
    const unsub = useProjectsStore.subscribe(notifySpy);

    // Exact same reference
    useProjectsStore.getState().updateProjectApp(target.id, target.app);
    // Deeply identical clone (like structuredClone during editor loadProject)
    useProjectsStore.getState().updateProjectApp(target.id, structuredClone(target.app));

    const afterIdentical = useProjectsStore.getState();
    expect(notifySpy).not.toHaveBeenCalled();
    expect(afterIdentical.projects).toBe(initialState.projects);
    expect(afterIdentical.projects[0]).toBe(target);
    expect(afterIdentical.projects[0]!.updatedAt).toBe(target.updatedAt);
    expect(afterIdentical.projects[1]).toBe(unchanged);

    unsub();
  });

  it("updates only the modified project while preserving object references for unrelated projects", () => {
    const initialState = useProjectsStore.getState();
    const target = initialState.projects[0]!;
    const sibling = initialState.projects[1]!;
    const editedApp = structuredClone(target.app);
    editedApp.name = "Atelier Pro Revised";

    useProjectsStore.getState().updateProjectApp(target.id, editedApp);

    const nextState = useProjectsStore.getState();
    expect(nextState.projects).not.toBe(initialState.projects);
    expect(nextState.projects[0]!.app.name).toBe("Atelier Pro Revised");
    expect(nextState.projects[1]).toBe(sibling);
  });

  it("ignores missing project IDs and no-op updateProject / status actions cleanly", () => {
    const initial = useProjectsStore.getState().projects;
    const target = initial[0]!;

    useProjectsStore.getState().updateProjectApp("prj_missing_nonexistent", structuredClone(target.app));
    useProjectsStore.getState().updateProject("prj_missing_nonexistent", { name: "Nope" });
    useProjectsStore.getState().updateProject(target.id, { name: target.name });
    useProjectsStore.getState().restoreProject(target.id);
    useProjectsStore.getState().setBuildStatus(target.id, target.buildStatus);
    useProjectsStore.getState().deleteProjectPermanently("prj_missing_nonexistent");

    expect(useProjectsStore.getState().projects).toBe(initial);
  });

  it("tracks monotonic editor revision across mutations/undo/redo and cancels stale autosave timers on project switch", () => {
    vi.useFakeTimers();
    const first = seedProjects[0]!;
    const second = seedProjects[1]!;

    useEditorStore.getState().loadProject(first.id, first.app);
    expect(useEditorStore.getState().revision).toBe(0);
    expect(useEditorStore.getState().saveStatus).toBe("saved");

    // Mutate project A -> triggers 450ms debounced autosave timer
    useEditorStore.getState().addComponent("button", { x: 40, y: 120 });
    expect(useEditorStore.getState().revision).toBe(1);
    expect(useEditorStore.getState().saveStatus).toBe("unsaved");

    // Switch immediately to project B before 450ms elapses
    useEditorStore.getState().loadProject(second.id, second.app);
    expect(useEditorStore.getState().projectId).toBe(second.id);
    expect(useEditorStore.getState().revision).toBe(0);
    expect(useEditorStore.getState().saveStatus).toBe("saved");

    // Advance past 450ms: project A timer was cancelled and cannot touch project B
    vi.advanceTimersByTime(600);
    expect(useEditorStore.getState().projectId).toBe(second.id);
    expect(useEditorStore.getState().app?.name).toBe(second.app.name);

    // Undo and redo increment revision deterministically
    useEditorStore.getState().addComponent("text", { x: 20, y: 60 });
    expect(useEditorStore.getState().revision).toBe(1);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().revision).toBe(2);
    useEditorStore.getState().redo();
    expect(useEditorStore.getState().revision).toBe(3);
  });

  it("binds matchMedia dark-mode listener once even if useThemeStore.hydrate is called repeatedly", () => {
    const addListenerSpy = vi.fn();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        media: "(prefers-color-scheme: dark)",
        addEventListener: addListenerSpy,
        removeEventListener: vi.fn(),
      })),
    });

    useThemeStore.getState().hydrate();
    useThemeStore.getState().hydrate();
    useThemeStore.getState().hydrate();

    expect(addListenerSpy).toHaveBeenCalledTimes(1);
  });
});
