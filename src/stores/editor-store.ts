import { applyPatches, enablePatches, type Patch, produceWithPatches } from "immer";
import { create } from "zustand";
import { componentDef, createComponent } from "@/config/components";
import { findNonOverlappingPosition } from "@/features/editor/layout";
import { clearOverrides, copyPlatformStyle, resetOverride, writeProps } from "@/features/editor/ops";
import {
  deleteSubtree,
  duplicateSubtree,
  groupComponents,
  reparentComponent,
  ungroupComponent,
} from "@/features/editor/tree";
import { saveAutosave } from "@/lib/storage/db";
import type {
  ActionEvent,
  AppComponent,
  AppSchema,
  ComponentAction,
  ComponentProps,
  ComponentType,
  DataBinding,
  EditScope,
  Platform,
  PlatformView,
  PropKey,
  Screen,
} from "@/types";
import { clamp, uid } from "@/utils/misc";

enablePatches();

export type LeftRailTool =
  | "select"
  | "components"
  | "screens"
  | "layers"
  | "assets"
  | "design-system"
  | "variables"
  | "database"
  | "apis"
  | "workflows"
  | "integrations"
  | "ai"
  | "settings";

export type InspectorTab = "Design" | "Layout" | "Actions" | "Data" | "Advanced";
export type DevicePreset = "pixel-9" | "iphone-16" | "tablet";

export interface HistoryEntry {
  id: string;
  label: string;
  patches: Patch[];
  inversePatches: Patch[];
  at: string;
}

interface EditorState {
  projectId: string | null;
  app: AppSchema | null;
  activeScreenId: string | null;
  selectedIds: string[];
  platformView: PlatformView;
  editScope: EditScope;
  activeTool: LeftRailTool;
  inspectorTab: InspectorTab;
  zoom: number;
  orientation: "portrait" | "landscape";
  devicePreset: DevicePreset;
  snapToGrid: boolean;
  gridSize: number;
  saveStatus: "saved" | "saving" | "unsaved";
  lastAutosaveAt: string | null;
  clipboard: AppComponent | null;
  past: HistoryEntry[];
  future: HistoryEntry[];
  txBaseApp: AppSchema | null;
  txLabel: string | null;
  aiDrawerOpen: boolean;
  revision: number;

  loadProject: (projectId: string, app: AppSchema) => void;
  setActiveScreen: (screenId: string) => void;
  selectComponent: (id: string | null, additive?: boolean) => void;
  setPlatformView: (view: PlatformView) => void;
  setEditScope: (scope: EditScope) => void;
  setActiveTool: (tool: LeftRailTool) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setZoom: (zoom: number) => void;
  setOrientation: (orientation: "portrait" | "landscape") => void;
  setDevicePreset: (preset: DevicePreset) => void;
  setSnapToGrid: (v: boolean) => void;
  setAiDrawerOpen: (v: boolean) => void;
  markSaved: () => void;

  // Transaction controls for continuous drag/resize
  beginTransaction: (label: string) => void;
  commitTransaction: () => void;

  addComponent: (type: ComponentType, at?: { x: number; y: number }, parentId?: string | null, extraProps?: Partial<ComponentProps>) => AppComponent | null;
  addScreen: (name: string) => Screen | null;
  deleteScreen: (screenId: string) => void;
  updateComponentProps: (id: string, patch: Partial<ComponentProps>, recordHistory?: boolean) => void;
  updateMultipleComponentProps: (updates: { id: string; patch: Partial<ComponentProps> }[], recordHistory?: boolean) => void;
  updateComponentMeta: (id: string, patch: Partial<Pick<AppComponent, "name" | "locked">>) => void;
  reparent: (id: string, parentId: string | null) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  wrapSelectedIn: (containerType: "column" | "row" | "container") => void;
  setComponentAction: (id: string, event: ActionEvent, action: ComponentAction) => void;
  setComponentBinding: (id: string, binding: DataBinding | null) => void;
  resetComponentOverride: (id: string, platform: Platform, key: PropKey) => void;
  resetComponentStyles: (id: string) => void;
  clearComponentOverrides: (id: string, platform: Platform) => void;
  copyComponentStyle: (id: string, from: Platform, to: Platform) => void;
  cutSelected: () => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  reorderLayer: (id: string, direction: "up" | "down" | "front" | "back") => void;
  updateTheme: (patch: Partial<AppSchema["theme"]>) => void;
  addVariable: (name: string, type: "string" | "number" | "boolean" | "list", value: string) => void;
  replaceApp: (next: AppSchema, label?: string) => void;

  undo: () => void;
  redo: () => void;
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

export function clearPendingAutosave(): void {
  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }
}

function scheduleAutosave(projectId: string | null, app: AppSchema | null, markDone: (targetProjectId: string, iso: string) => void) {
  if (!projectId || !app) return;
  clearPendingAutosave();
  const targetProjectId = projectId;
  autosaveTimer = setTimeout(() => {
    autosaveTimer = null;
    void saveAutosave(targetProjectId, app).then(() => {
      markDone(targetProjectId, new Date().toISOString());
    });
  }, 450);
}

function mutateWithPatches(
  state: EditorState,
  label: string,
  recipe: (draft: AppSchema) => void,
  record = true,
): Partial<EditorState> {
  if (!state.app) return {};
  const [nextApp, patches, inversePatches] = produceWithPatches(state.app, recipe);
  if (patches.length === 0) return {};

  const nextRevision = state.revision + 1;
  if (!record || state.txBaseApp) {
    return { app: nextApp, revision: nextRevision, saveStatus: "unsaved" };
  }

  const entry: HistoryEntry = {
    id: uid("hist"),
    label,
    patches,
    inversePatches,
    at: new Date().toISOString(),
  };

  return {
    app: nextApp,
    revision: nextRevision,
    past: [...state.past.slice(-39), entry],
    future: [],
    saveStatus: "unsaved",
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: null,
  app: null,
  activeScreenId: null,
  selectedIds: [],
  platformView: "both",
  editScope: "shared",
  activeTool: "components",
  inspectorTab: "Design",
  zoom: 0.85,
  orientation: "portrait",
  devicePreset: "pixel-9",
  snapToGrid: true,
  gridSize: 8,
  saveStatus: "saved",
  lastAutosaveAt: null,
  clipboard: null,
  past: [],
  future: [],
  txBaseApp: null,
  txLabel: null,
  aiDrawerOpen: false,
  revision: 0,

  loadProject: (projectId, app) => {
    clearPendingAutosave();
    const firstScreen = app.screens.find((s) => s.id === app.initialScreenId) ?? app.screens[0] ?? null;
    set({
      projectId,
      app: structuredClone(app),
      activeScreenId: firstScreen?.id ?? null,
      selectedIds: firstScreen?.components[0] ? [firstScreen.components[0].id] : [],
      past: [],
      future: [],
      txBaseApp: null,
      txLabel: null,
      revision: 0,
      saveStatus: "saved",
    });
  },
  setActiveScreen: (activeScreenId) => set({ activeScreenId, selectedIds: [] }),
  selectComponent: (id, additive = false) =>
    set((s) => {
      if (!id) return { selectedIds: [] };
      if (!additive) return { selectedIds: [id] };
      return {
        selectedIds: s.selectedIds.includes(id)
          ? s.selectedIds.filter((x) => x !== id)
          : [...s.selectedIds, id],
      };
    }),
  setPlatformView: (platformView) =>
    set((s) => ({
      platformView,
      editScope: platformView === "both" ? s.editScope : platformView,
    })),
  setEditScope: (editScope) => set({ editScope }),
  setActiveTool: (activeTool) => set({ activeTool }),
  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  setZoom: (zoom) => set({ zoom: clamp(zoom, 0.25, 4) }),
  setOrientation: (orientation) => set({ orientation }),
  setDevicePreset: (devicePreset) => set({ devicePreset }),
  setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
  setAiDrawerOpen: (aiDrawerOpen) => set({ aiDrawerOpen }),
  markSaved: () => set((s) => (s.saveStatus === "saved" ? s : { saveStatus: "saved" })),

  beginTransaction: (label) => {
    const { app, txBaseApp } = get();
    if (!app || txBaseApp) return;
    set({ txBaseApp: structuredClone(app), txLabel: label });
  },

  commitTransaction: () => {
    const { app, txBaseApp, txLabel } = get();
    if (!app || !txBaseApp) {
      set({ txBaseApp: null, txLabel: null });
      return;
    }
    const [, patches, inversePatches] = produceWithPatches(txBaseApp, (draft) => {
      draft.name = app.name;
      draft.initialScreenId = app.initialScreenId;
      draft.theme = app.theme;
      draft.screens = app.screens;
      draft.navigation = app.navigation;
      draft.variables = app.variables;
      draft.workflows = app.workflows;
    });
    if (patches.length === 0) {
      set({ txBaseApp: null, txLabel: null });
      return;
    }
    const entry: HistoryEntry = {
      id: uid("hist"),
      label: txLabel ?? "Transform",
      patches,
      inversePatches,
      at: new Date().toISOString(),
    };
    set((s) => ({
      txBaseApp: null,
      txLabel: null,
      past: [...s.past.slice(-39), entry],
      future: [],
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  addComponent: (type, at, parentId = null, extraProps) => {
    const { app, activeScreenId } = get();
    if (!app || !activeScreenId) return null;
    const screen = app.screens.find((s) => s.id === activeScreenId);
    const def = componentDef(type);
    const pos =
      at ??
      findNonOverlappingPosition({
        existing: screen?.components ?? [],
        w: extraProps?.w ?? def.w,
        h: extraProps?.h ?? def.h,
        parentId,
      });
    const created = createComponent(type, pos);
    created.parentId = parentId;
    if (extraProps) {
      created.props = { ...created.props, ...extraProps };
    }
    set((s) => ({
      ...mutateWithPatches(s, `Add ${created.name}`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        scr?.components.push(created);
      }),
      selectedIds: [created.id],
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
    return created;
  },

  addScreen: (name) => {
    const { app } = get();
    if (!app) return null;
    const screen: Screen = {
      id: uid("scr"),
      name,
      components: [createComponent("appbar", { x: 0, y: 0 }, `${name} bar`)],
    };
    set((s) => ({
      ...mutateWithPatches(s, `Add screen ${name}`, (draft) => {
        draft.screens.push(screen);
      }),
      activeScreenId: screen.id,
      selectedIds: [],
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
    return screen;
  },

  deleteScreen: (screenId) => {
    const { app, activeScreenId } = get();
    if (!app || app.screens.length <= 1) return;
    set((s) => {
      const update = mutateWithPatches(s, "Delete screen", (draft) => {
        draft.screens = draft.screens.filter((x) => x.id !== screenId);
      });
      const remaining = update.app?.screens ?? app.screens;
      return {
        ...update,
        activeScreenId: activeScreenId === screenId ? (remaining[0]?.id ?? null) : activeScreenId,
        selectedIds: [],
      };
    });
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  updateComponentProps: (id, patch, recordHistory = true) => {
    const { activeScreenId, editScope } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(
        s,
        "Update properties",
        (draft) => {
          const scr = draft.screens.find((x) => x.id === activeScreenId);
          if (!scr) return;
          scr.components = scr.components.map((c) => (c.id === id ? writeProps(c, editScope, patch) : c));
        },
        recordHistory,
      ),
    );
    if (recordHistory) {
      scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
    }
  },

  updateMultipleComponentProps: (updates, recordHistory = true) => {
    const { activeScreenId, editScope } = get();
    if (!activeScreenId || updates.length === 0) return;
    const map = new Map(updates.map((u) => [u.id, u.patch]));
    set((s) =>
      mutateWithPatches(
        s,
        "Move components",
        (draft) => {
          const scr = draft.screens.find((x) => x.id === activeScreenId);
          if (!scr) return;
          scr.components = scr.components.map((c) => {
            const patch = map.get(c.id);
            return patch ? writeProps(c, editScope, patch) : c;
          });
        },
        recordHistory,
      ),
    );
    if (recordHistory) {
      scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
        set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
      );
    }
  },

  updateComponentMeta: (id, patch) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, "Update layer", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        const cmp = scr?.components.find((c) => c.id === id);
        if (cmp) Object.assign(cmp, patch);
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  reparent: (id, parentId) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, "Reparent layer", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (scr) scr.components = reparentComponent(scr.components, id, parentId);
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  groupSelected: () => {
    const { activeScreenId, selectedIds } = get();
    if (!activeScreenId || selectedIds.length < 2) return;
    let newGroupId: string | null = null;
    set((s) => ({
      ...mutateWithPatches(s, "Group components", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (!scr) return;
        const res = groupComponents(scr.components, selectedIds);
        scr.components = res.next;
        newGroupId = res.groupId;
      }),
      selectedIds: newGroupId ? [newGroupId] : selectedIds,
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  ungroupSelected: () => {
    const { activeScreenId, selectedIds } = get();
    if (!activeScreenId || selectedIds.length === 0) return;
    set((s) =>
      mutateWithPatches(s, "Ungroup components", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (scr && selectedIds[0]) {
          scr.components = ungroupComponent(scr.components, selectedIds[0]);
        }
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  setComponentAction: (id, event, action) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, `Set ${event} action`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        const cmp = scr?.components.find((c) => c.id === id);
        if (cmp) cmp.actions[event] = action;
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  setComponentBinding: (id, binding) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, "Update data binding", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        const cmp = scr?.components.find((c) => c.id === id);
        if (cmp) cmp.binding = binding;
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  resetComponentOverride: (id, platform, key) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, `Reset ${platform} override`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (scr) scr.components = scr.components.map((c) => (c.id === id ? resetOverride(c, platform, key) : c));
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  resetComponentStyles: (id) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, "Reset styles", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (!scr) return;
        scr.components = scr.components.map((c) => {
          if (c.id !== id) return c;
          const def = componentDef(c.type);
          return {
            ...c,
            props: {
              x: c.props.x,
              y: c.props.y,
              w: c.props.w,
              h: c.props.h,
              text: c.props.text,
              placeholder: c.props.placeholder,
              items: c.props.items,
              active: c.props.active,
              ...def.props,
            },
            overrides: {},
          };
        });
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  wrapSelectedIn: (containerType) => {
    const { activeScreenId, selectedIds } = get();
    if (!activeScreenId || selectedIds.length === 0) return;
    let wrapperId = "";
    set((s) => ({
      ...mutateWithPatches(s, `Wrap in ${containerType}`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (!scr) return;
        const targets = scr.components.filter((c) => selectedIds.includes(c.id));
        if (targets.length === 0) return;
        const first = targets[0]!;
        const wrapper = createComponent(containerType, { x: first.props.x, y: first.props.y });
        wrapper.parentId = first.parentId;
        wrapperId = wrapper.id;
        for (const t of targets) {
          t.parentId = wrapper.id;
        }
        scr.components.push(wrapper);
      }),
      selectedIds: wrapperId ? [wrapperId] : selectedIds,
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  cutSelected: () => {
    get().copySelected();
    get().deleteSelected();
  },

  clearComponentOverrides: (id, platform) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, `Clear ${platform} overrides`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (scr) scr.components = scr.components.map((c) => (c.id === id ? clearOverrides(c, platform) : c));
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  copyComponentStyle: (id, from, to) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, `Copy ${from} -> ${to}`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (scr) scr.components = scr.components.map((c) => (c.id === id ? copyPlatformStyle(c, from, to) : c));
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  deleteSelected: () => {
    const { activeScreenId, selectedIds } = get();
    if (!activeScreenId || selectedIds.length === 0) return;
    set((s) => ({
      ...mutateWithPatches(s, "Delete selection", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (!scr) return;
        for (const id of selectedIds) {
          scr.components = deleteSubtree(scr.components, id);
        }
      }),
      selectedIds: [],
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  duplicateSelected: () => {
    const { activeScreenId, selectedIds } = get();
    if (!activeScreenId || selectedIds.length === 0) return;
    const newIds: string[] = [];
    set((s) => ({
      ...mutateWithPatches(s, "Duplicate selection", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (!scr) return;
        for (const id of selectedIds) {
          const res = duplicateSubtree(scr.components, id);
          scr.components = res.next;
          if (res.newRootId) newIds.push(res.newRootId);
        }
      }),
      selectedIds: newIds,
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  copySelected: () => {
    const { app, activeScreenId, selectedIds } = get();
    if (!app || !activeScreenId || selectedIds.length === 0) return;
    const screen = app.screens.find((s) => s.id === activeScreenId);
    const target = screen?.components.find((c) => c.id === selectedIds[0]);
    if (target) set({ clipboard: structuredClone(target) });
  },

  pasteClipboard: () => {
    const { activeScreenId, clipboard } = get();
    if (!activeScreenId || !clipboard) return;
    const copy: AppComponent = {
      ...structuredClone(clipboard),
      id: uid("cmp"),
      name: `${clipboard.name} Copy`,
      props: { ...clipboard.props, x: clipboard.props.x + 16, y: clipboard.props.y + 16 },
    };
    set((s) => ({
      ...mutateWithPatches(s, "Paste component", (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        scr?.components.push(copy);
      }),
      selectedIds: [copy.id],
    }));
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  reorderLayer: (id, direction) => {
    const { activeScreenId } = get();
    if (!activeScreenId) return;
    set((s) =>
      mutateWithPatches(s, `Move layer ${direction}`, (draft) => {
        const scr = draft.screens.find((x) => x.id === activeScreenId);
        if (!scr) return;
        const idx = scr.components.findIndex((c) => c.id === id);
        if (idx === -1) return;
        const target =
          direction === "front"
            ? scr.components.length - 1
            : direction === "back"
              ? 0
              : direction === "up"
                ? idx + 1
                : idx - 1;
        if (target < 0 || target >= scr.components.length || target === idx) return;
        const [moved] = scr.components.splice(idx, 1);
        if (moved) scr.components.splice(target, 0, moved);
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  updateTheme: (patch) => {
    set((s) =>
      mutateWithPatches(s, "Update theme", (draft) => {
        Object.assign(draft.theme, patch);
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  addVariable: (name, type, value) => {
    set((s) =>
      mutateWithPatches(s, `Add variable ${name}`, (draft) => {
        draft.variables.push({ id: uid("var"), name, type, value });
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  replaceApp: (next, label = "Replace schema") => {
    set((s) =>
      mutateWithPatches(s, label, (draft) => {
        draft.name = next.name;
        draft.initialScreenId = next.initialScreenId;
        draft.theme = next.theme;
        draft.screens = next.screens;
        draft.navigation = next.navigation;
        draft.variables = next.variables;
        draft.workflows = next.workflows;
      }),
    );
    scheduleAutosave(get().projectId, get().app, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  undo: () => {
    const { past, app, future } = get();
    if (past.length === 0 || !app) return;
    const entry = past[past.length - 1]!;
    const prevApp = applyPatches(app, entry.inversePatches);
    set({
      app: prevApp,
      past: past.slice(0, -1),
      future: [entry, ...future].slice(0, 40),
      saveStatus: "unsaved",
      revision: get().revision + 1,
    });
    scheduleAutosave(get().projectId, prevApp, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },

  redo: () => {
    const { past, app, future } = get();
    if (future.length === 0 || !app) return;
    const entry = future[0]!;
    const nextApp = applyPatches(app, entry.patches);
    set({
      app: nextApp,
      past: [...past, entry].slice(-40),
      future: future.slice(1),
      saveStatus: "unsaved",
      revision: get().revision + 1,
    });
    scheduleAutosave(get().projectId, nextApp, (targetProjectId, iso) =>
      set((st) => (st.projectId === targetProjectId ? { lastAutosaveAt: iso, saveStatus: "saved" } : st)),
    );
  },
}));
