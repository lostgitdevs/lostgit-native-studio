"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  Box,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Eye,
  EyeOff,
  FolderPlus,
  Grid,
  Hand,
  Hash,
  ImageIcon,
  Layers,
  Lock,
  Maximize2,
  MousePointer,
  Palette,
  PanelLeft,
  PanelRight,
  Pencil,
  Plug,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Star,
  TabletSmartphone,
  Trash2,
  Ungroup,
  Unlock,
  Upload,
  Webhook,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { MobileComponentRenderer } from "@/components/common/app-renderer";
import { ColorPickerField } from "@/components/studio/color-picker-field";
import { PropertiesInspector } from "@/components/studio/properties-inspector";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import {
  componentCategories,
  componentDef,
  componentDefs,
  type ComponentDef,
} from "@/config/components";
import {
  clientPointToFrameCoords,
  computeResizeRect,
  type ResizeHandle,
} from "@/features/editor/layout";
import { resolveProps, SCREEN_H, SCREEN_W, snapRect } from "@/features/editor/ops";
import { buildComponentTree, flattenTree, isContainerType, type TreeNode } from "@/features/editor/tree";
import { safeGetStorageItem, safeSetStorageItem } from "@/lib/storage/safeStorage";
import { cn } from "@/lib/utils";
import { useAssetsStore } from "@/stores/assets-store";
import { type LeftRailTool, useEditorStore } from "@/stores/editor-store";
import type { AppComponent, ComponentProps, ComponentType, Platform } from "@/types";
import { clamp, isTypingTarget } from "@/utils/misc";

type InteractionMode =
  | "idle"
  | "selecting"
  | "dragging"
  | "resizing"
  | "panning"
  | "editingText"
  | "marqueeSelecting";

const FAVORITE_COMPS_KEY = "lostgit-fav-components";
const RECENT_COMPS_KEY = "lostgit-recent-components";
const PANEL_PREFS_KEY = "lostgit-panel-prefs";

const RESIZE_HANDLES: { id: ResizeHandle; className: string; cursor: string }[] = [
  { id: "nw", className: "-top-1.5 -left-1.5", cursor: "cursor-nwse-resize" },
  { id: "n", className: "-top-1.5 left-1/2 -translate-x-1/2", cursor: "cursor-ns-resize" },
  { id: "ne", className: "-top-1.5 -right-1.5", cursor: "cursor-nesw-resize" },
  { id: "e", className: "top-1/2 -right-1.5 -translate-y-1/2", cursor: "cursor-ew-resize" },
  { id: "se", className: "-bottom-1.5 -right-1.5", cursor: "cursor-nwse-resize" },
  { id: "s", className: "-bottom-1.5 left-1/2 -translate-x-1/2", cursor: "cursor-ns-resize" },
  { id: "sw", className: "-bottom-1.5 -left-1.5", cursor: "cursor-nesw-resize" },
  { id: "w", className: "top-1/2 -left-1.5 -translate-y-1/2", cursor: "cursor-ew-resize" },
];

const ZOOM_PRESETS = [0.25, 0.5, 0.75, 0.85, 1, 1.25, 1.5, 2, 4];

const railTools: { id: LeftRailTool; label: string; icon: typeof MousePointer; route?: string }[] = [
  { id: "select", label: "Select", icon: MousePointer },
  { id: "components", label: "Components", icon: Box },
  { id: "screens", label: "Screens", icon: AppWindow },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "assets", label: "Assets", icon: ImageIcon },
  { id: "design-system", label: "Design System", icon: Palette },
  { id: "variables", label: "Variables", icon: Hash },
  { id: "database", label: "Database", icon: Database, route: "database" },
  { id: "apis", label: "APIs", icon: Webhook, route: "integrations" },
  { id: "workflows", label: "Workflows", icon: Workflow, route: "workflows" },
  { id: "integrations", label: "Integrations", icon: Plug, route: "integrations" },
  { id: "ai", label: "AI Assistant", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings, route: "settings" },
];

function DraggablePaletteTile({
  def,
  isFavorite,
  onToggleFavorite,
  onQuickAdd,
}: {
  def: ComponentDef;
  isFavorite: boolean;
  onToggleFavorite: (type: ComponentType) => void;
  onQuickAdd: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${def.type}`,
    data: { kind: "palette", type: def.type, label: def.label },
  });
  const Icon = def.icon;

  return (
    <div className="relative group">
      <button
        ref={setNodeRef}
        type="button"
        {...listeners}
        {...attributes}
        onClick={onQuickAdd}
        className={cn(
          "w-full p-2.5 rounded-lg border border-border bg-card hover:bg-hover hover:border-primary/40 text-left flex flex-col gap-1.5 transition-colors cursor-grab active:cursor-grabbing",
          isDragging && "opacity-45",
        )}
        title={`Click to add ${def.label} or drag onto screen`}
      >
        <Icon className="h-3.5 w-3.5 text-primary" />
        <span className="text-[11px] font-medium truncate w-full pr-3">{def.label}</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(def.type);
        }}
        className={cn(
          "absolute top-1.5 right-1.5 p-0.5 rounded transition-opacity",
          isFavorite ? "opacity-100 text-amber-400" : "opacity-0 group-hover:opacity-70 text-muted-foreground hover:text-amber-400",
        )}
        title={isFavorite ? "Remove favorite" : "Favorite component"}
        aria-label={`Toggle favorite ${def.label}`}
      >
        <Star className={cn("h-3 w-3", isFavorite && "fill-amber-400")} />
      </button>
    </div>
  );
}

function DroppableContainerOverlay({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn("w-full h-full", isOver && "ring-2 ring-primary/80 rounded-lg")}
    >
      {children}
    </div>
  );
}

function DroppableFrame({
  id,
  frameRef,
  children,
  className,
  style,
  onPointerDown,
}: {
  id: string;
  frameRef: (el: HTMLDivElement | null) => void;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const mergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node);
      frameRef(node);
    },
    [setNodeRef, frameRef],
  );

  return (
    <div
      ref={mergedRef}
      onPointerDown={onPointerDown}
      style={style}
      className={cn(className, isOver && "ring-2 ring-primary ring-offset-2 ring-offset-background")}
    >
      {children}
    </div>
  );
}

export function VisualBuilder() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "";

  const app = useEditorStore((s) => s.app);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const platformView = useEditorStore((s) => s.platformView);
  const editScope = useEditorStore((s) => s.editScope);
  const activeTool = useEditorStore((s) => s.activeTool);
  const inspectorTab = useEditorStore((s) => s.inspectorTab);
  const zoom = useEditorStore((s) => s.zoom);
  const orientation = useEditorStore((s) => s.orientation);
  const devicePreset = useEditorStore((s) => s.devicePreset);
  const snapToGrid = useEditorStore((s) => s.snapToGrid);
  const gridSize = useEditorStore((s) => s.gridSize);
  const pastCount = useEditorStore((s) => s.past.length);
  const recentHistory = useEditorStore((s) => s.past);

  const setActiveScreen = useEditorStore((s) => s.setActiveScreen);
  const selectComponent = useEditorStore((s) => s.selectComponent);
  const setEditScope = useEditorStore((s) => s.setEditScope);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setInspectorTab = useEditorStore((s) => s.setInspectorTab);
  const setZoom = useEditorStore((s) => s.setZoom);
  const setOrientation = useEditorStore((s) => s.setOrientation);
  const setDevicePreset = useEditorStore((s) => s.setDevicePreset);
  const setSnapToGrid = useEditorStore((s) => s.setSnapToGrid);
  const setAiDrawerOpen = useEditorStore((s) => s.setAiDrawerOpen);
  const beginTransaction = useEditorStore((s) => s.beginTransaction);
  const commitTransaction = useEditorStore((s) => s.commitTransaction);
  const addComponent = useEditorStore((s) => s.addComponent);
  const addScreen = useEditorStore((s) => s.addScreen);
  const deleteScreen = useEditorStore((s) => s.deleteScreen);
  const updateComponentProps = useEditorStore((s) => s.updateComponentProps);
  const updateMultipleComponentProps = useEditorStore((s) => s.updateMultipleComponentProps);
  const updateComponentMeta = useEditorStore((s) => s.updateComponentMeta);
  const reparent = useEditorStore((s) => s.reparent);
  const groupSelected = useEditorStore((s) => s.groupSelected);
  const ungroupSelected = useEditorStore((s) => s.ungroupSelected);
  const wrapSelectedIn = useEditorStore((s) => s.wrapSelectedIn);
  const setComponentAction = useEditorStore((s) => s.setComponentAction);
  const setComponentBinding = useEditorStore((s) => s.setComponentBinding);
  const resetComponentOverride = useEditorStore((s) => s.resetComponentOverride);
  const resetComponentStyles = useEditorStore((s) => s.resetComponentStyles);
  const clearComponentOverrides = useEditorStore((s) => s.clearComponentOverrides);
  const copyComponentStyle = useEditorStore((s) => s.copyComponentStyle);
  const cutSelected = useEditorStore((s) => s.cutSelected);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const copySelected = useEditorStore((s) => s.copySelected);
  const pasteClipboard = useEditorStore((s) => s.pasteClipboard);
  const reorderLayer = useEditorStore((s) => s.reorderLayer);
  const updateTheme = useEditorStore((s) => s.updateTheme);
  const addVariable = useEditorStore((s) => s.addVariable);

  const assets = useAssetsStore((s) => s.assets);
  const assetsLoaded = useAssetsStore((s) => s.loaded);
  const loadAssets = useAssetsStore((s) => s.loadAssets);
  const uploadAsset = useAssetsStore((s) => s.uploadAsset);
  const removeAsset = useAssetsStore((s) => s.removeAsset);
  const assetInputRef = useRef<HTMLInputElement | null>(null);

  const [compSearch, setCompSearch] = useState("");
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [favoriteTypes, setFavoriteTypes] = useState<ComponentType[]>(() => {
    try {
      const saved = safeGetStorageItem(FAVORITE_COMPS_KEY);
      return saved ? (JSON.parse(saved) as ComponentType[]) : [];
    } catch {
      return [];
    }
  });
  const [recentTypes, setRecentTypes] = useState<ComponentType[]>(() => {
    try {
      const saved = safeGetStorageItem(RECENT_COMPS_KEY);
      return saved ? (JSON.parse(saved) as ComponentType[]) : [];
    } catch {
      return [];
    }
  });
  const [newScreenName, setNewScreenName] = useState("");
  const [varName, setVarName] = useState("");
  const [varValue, setVarValue] = useState("");
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [showGrid, setShowGrid] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<"canvas" | "library" | "inspector">("canvas");
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(() => {
    try {
      const saved = safeGetStorageItem(PANEL_PREFS_KEY);
      return saved ? Boolean((JSON.parse(saved) as { leftCollapsed?: boolean }).leftCollapsed) : false;
    } catch {
      return false;
    }
  });
  const [rightCollapsed, setRightCollapsed] = useState<boolean>(() => {
    try {
      const saved = safeGetStorageItem(PANEL_PREFS_KEY);
      return saved ? Boolean((JSON.parse(saved) as { rightCollapsed?: boolean }).rightCollapsed) : false;
    } catch {
      return false;
    }
  });
  const [panMode, setPanMode] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextVal, setEditingTextVal] = useState("");
  const [activeDndLabel, setActiveDndLabel] = useState<string | null>(null);
  const [liveResizeSize, setLiveResizeSize] = useState<{ id: string; w: number; h: number } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{ platform: Platform; x: number; y: number; w: number; h: number } | null>(null);

  const interactionModeRef = useRef<InteractionMode>("idle");
  const frameRefs = useRef<Record<Platform, HTMLDivElement | null>>({ android: null, ios: null });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  useEffect(() => {
    safeSetStorageItem(PANEL_PREFS_KEY, JSON.stringify({ leftCollapsed, rightCollapsed }));
  }, [leftCollapsed, rightCollapsed]);

  useEffect(() => {
    if (!assetsLoaded) {
      void loadAssets();
    }
  }, [assetsLoaded, loadAssets]);

  const recordRecentType = useCallback((type: ComponentType) => {
    setRecentTypes((prev) => {
      const next = [type, ...prev.filter((t) => t !== type)].slice(0, 4);
      safeSetStorageItem(RECENT_COMPS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const toggleFavoriteType = useCallback((type: ComponentType) => {
    setFavoriteTypes((prev) => {
      const next = prev.includes(type) ? prev.filter((t) => t !== type) : [type, ...prev];
      safeSetStorageItem(FAVORITE_COMPS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Space-to-pan, Arrow-key 1px / Shift+Arrow 10px nudge, F fit, Enter edit, Esc hierarchy
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === "Space" && !spacePressed) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }
      if (!app || !activeScreenId) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "x") {
        e.preventDefault();
        cutSelected();
        return;
      }
      if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setZoom(0.85);
        setPanOffset({ x: 0, y: 0 });
        return;
      }
      if (selectedIds.length === 0) return;

      const scr = app.screens.find((s) => s.id === activeScreenId);
      const target = scr?.components.find((c) => c.id === selectedIds[0]);
      if (!target) return;

      if (e.key === "Enter" && !e.shiftKey) {
        const isEditable =
          target.type === "text" ||
          target.type === "heading" ||
          target.type === "button" ||
          target.type === "appbar" ||
          target.type === "payment";
        if (isEditable && !target.locked) {
          e.preventDefault();
          const rp = resolveProps(target, editScope === "ios" ? "ios" : "android");
          setEditingTextId(target.id);
          setEditingTextVal(rp.text ?? target.name);
        }
        return;
      }

      if (e.key === "Escape") {
        if (target.parentId) selectComponent(target.parentId);
        else selectComponent(null);
        return;
      }

      if (target.locked) return;
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      const plat: Platform = editScope === "ios" ? "ios" : "android";
      const updates: { id: string; patch: Partial<ComponentProps> }[] = [];
      for (const sid of selectedIds) {
        const cmp = scr?.components.find((c) => c.id === sid);
        if (!cmp || cmp.locked) continue;
        const rp = resolveProps(cmp, plat);
        updates.push({ id: cmp.id, patch: { x: rp.x + dx, y: rp.y + dy } });
      }
      updateMultipleComponentProps(updates);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    app,
    activeScreenId,
    selectedIds,
    editScope,
    spacePressed,
    updateMultipleComponentProps,
    groupSelected,
    ungroupSelected,
    cutSelected,
    selectComponent,
    setZoom,
  ]);

  if (!app) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
        Loading workspace schema...
      </div>
    );
  }

  const screen = app.screens.find((s) => s.id === activeScreenId) ?? app.screens[0];
  const components = screen?.components ?? [];
  const treeNodes = buildComponentTree(components);
  const flatTree = flattenTree(treeNodes);
  const selectedComponents = components.filter((c) => selectedIds.includes(c.id));
  const selected = selectedComponents[0] ?? null;

  const frameW = devicePreset === "tablet" ? 540 : orientation === "landscape" ? SCREEN_H : SCREEN_W;
  const frameH = devicePreset === "tablet" ? 720 : orientation === "landscape" ? SCREEN_W : SCREEN_H;

  const handleDndStart = (e: DragStartEvent) => {
    const data = e.active.data.current as { label?: string } | undefined;
    setActiveDndLabel(data?.label ?? "Component");
  };

  const handleDndEnd = (e: DragEndEvent) => {
    setActiveDndLabel(null);
    const data = e.active.data.current as { kind?: string; type?: ComponentType } | undefined;
    if (data?.kind !== "palette" || !data.type || !e.over) return;

    const overId = String(e.over.id);
    const def = componentDef(data.type);

    if (overId.startsWith("container:")) {
      const parentId = overId.replace("container:", "");
      const created = addComponent(data.type, { x: 8, y: 8 }, parentId);
      if (created) {
        recordRecentType(data.type);
        toast.success(`Added ${def.label} inside container`);
      }
      return;
    }

    const targetPlatform: Platform = overId === "frame-ios" ? "ios" : "android";
    const frameEl = frameRefs.current[targetPlatform];
    const translated = e.active.rect.current.translated;
    let exactAt: { x: number; y: number } | undefined;

    if (frameEl && translated) {
      const frameRect = frameEl.getBoundingClientRect();
      const centerClientX = translated.left + translated.width / 2;
      const centerClientY = translated.top + translated.height / 2;
      const logical = clientPointToFrameCoords({
        clientX: centerClientX,
        clientY: centerClientY,
        frameRect,
        zoom,
      });
      exactAt = {
        x: clamp(logical.x - Math.round(def.w / 2), 8, Math.max(8, frameW - def.w - 8)),
        y: clamp(logical.y - Math.round(def.h / 2), 8, Math.max(8, frameH - def.h - 8)),
      };
    }

    const created = addComponent(data.type, exactAt, null);
    if (created) {
      recordRecentType(data.type);
      toast.success(`Placed ${def.label}`);
    }
  };

  const startPointerDrag = (
    e: React.PointerEvent<HTMLElement>,
    cmp: AppComponent,
    mode: "move" | "resize",
    handle: ResizeHandle = "se",
  ) => {
    if (panMode || spacePressed || e.button === 1 || cmp.locked || editingTextId === cmp.id) return;
    if (interactionModeRef.current !== "idle") return;
    e.stopPropagation();

    const plat: Platform = editScope === "ios" ? "ios" : "android";
    const activeSel = selectedIds.includes(cmp.id) ? selectedIds : e.shiftKey ? [...selectedIds, cmp.id] : [cmp.id];
    selectComponent(cmp.id, e.shiftKey);

    const startX = e.clientX;
    const startY = e.clientY;
    const origTargets = activeSel
      .map((sid) => components.find((c) => c.id === sid))
      .filter((c): c is AppComponent => Boolean(c) && !c!.locked)
      .map((c) => {
        const rp = resolveProps(c, plat);
        return { cmp: c, rect: { x: rp.x, y: rp.y, w: rp.w, h: rp.h }, minW: rp.minW, minH: rp.minH, maxW: rp.maxW, maxH: rp.maxH, aspect: rp.aspectRatioLocked };
      });

    if (origTargets.length === 0) return;

    const primaryOrig = origTargets[0]!;
    const targetParent = cmp.parentId ? components.find((p) => p.id === cmp.parentId) : null;
    const parentAutoLayout =
      targetParent &&
      (targetParent.props.autoLayout === "horizontal" || targetParent.props.autoLayout === "vertical");

    let txStarted = false;
    let lastReorderedStep = 0;
    const pointerTarget = e.currentTarget;
    try {
      pointerTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback in non-browser JSDOM
    }

    interactionModeRef.current = mode === "move" ? "selecting" : "resizing";

    const cleanup = () => {
      if (txStarted) {
        commitTransaction();
        txStarted = false;
      }
      interactionModeRef.current = "idle";
      setGuides({ v: [], h: [] });
      setLiveResizeSize(null);
      try {
        if (pointerTarget.hasPointerCapture(e.pointerId)) {
          pointerTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore in tests
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
    };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / Math.max(0.1, zoom);
      const dy = (ev.clientY - startY) / Math.max(0.1, zoom);

      if (mode === "move" && !txStarted) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
        interactionModeRef.current = "dragging";
        beginTransaction(activeSel.length > 1 ? `Move ${activeSel.length} items` : `Move ${cmp.name}`);
        txStarted = true;
      } else if (mode === "resize" && !txStarted) {
        beginTransaction(`Resize ${cmp.name}`);
        txStarted = true;
      }

      if (mode === "move") {
        // Inside an auto-layout container, dragging reorders child index cleanly
        if (parentAutoLayout && targetParent) {
          const isHoriz = targetParent.props.autoLayout === "horizontal";
          const axisDelta = isHoriz ? dx : dy;
          const stepIdx = Math.trunc(axisDelta / 36);
          if (stepIdx !== lastReorderedStep) {
            reorderLayer(cmp.id, stepIdx > lastReorderedStep ? "up" : "down");
            lastReorderedStep = stepIdx;
          }
          return;
        }

        const allowSnap = snapToGrid && !ev.altKey;
        if (origTargets.length === 1 && allowSnap) {
          const raw = {
            x: primaryOrig.rect.x + dx,
            y: primaryOrig.rect.y + dy,
            w: primaryOrig.rect.w,
            h: primaryOrig.rect.h,
          };
          const others = components
            .filter((o) => o.id !== cmp.id && o.parentId === cmp.parentId)
            .map((o) => {
              const rp = resolveProps(o, plat);
              return { x: rp.x, y: rp.y, w: rp.w, h: rp.h };
            });
          const snapped = snapRect(raw, others, gridSize);
          setGuides(snapped.guides);
          updateComponentProps(cmp.id, { x: snapped.x, y: snapped.y }, false);
        } else {
          setGuides({ v: [], h: [] });
          updateMultipleComponentProps(
            origTargets.map((t) => ({
              id: t.cmp.id,
              patch: {
                x: Math.round(t.rect.x + dx),
                y: Math.round(t.rect.y + dy),
              },
            })),
            false,
          );
        }
      } else {
        const nextRect = computeResizeRect({
          handle,
          orig: primaryOrig.rect,
          dx,
          dy,
          keepAspect: Boolean(ev.shiftKey || primaryOrig.aspect),
          fromCenter: ev.altKey,
          minW: primaryOrig.minW ?? 20,
          minH: primaryOrig.minH ?? 16,
          maxW: primaryOrig.maxW ?? 1200,
          maxH: primaryOrig.maxH ?? 2000,
        });
        setLiveResizeSize({ id: cmp.id, w: nextRect.w, h: nextRect.h });
        updateComponentProps(
          cmp.id,
          { x: nextRect.x, y: nextRect.y, w: nextRect.w, h: nextRect.h, responsive: "fixed" },
          false,
        );
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const handleCanvasBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isMiddle = e.button === 1;
    if (!panMode && !spacePressed && !isMiddle) return;
    e.preventDefault();
    interactionModeRef.current = "panning";
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...panOffset };
    const onMove = (ev: PointerEvent) => {
      setPanOffset({ x: orig.x + (ev.clientX - startX), y: orig.y + (ev.clientY - startY) });
    };
    const onUp = () => {
      interactionModeRef.current = "idle";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleFrameEmptyPointerDown = (e: React.PointerEvent<HTMLDivElement>, platform: Platform) => {
    if (panMode || spacePressed || e.button !== 0 || interactionModeRef.current !== "idle") return;
    const frameEl = frameRefs.current[platform];
    if (!frameEl) return;

    e.stopPropagation();
    interactionModeRef.current = "marqueeSelecting";
    const frameRect = frameEl.getBoundingClientRect();
    const startPt = clientPointToFrameCoords({ clientX: e.clientX, clientY: e.clientY, frameRect, zoom });
    let dragged = false;

    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4 && !dragged) return;
      dragged = true;
      const curPt = clientPointToFrameCoords({ clientX: ev.clientX, clientY: ev.clientY, frameRect, zoom });
      setMarqueeRect({
        platform,
        x: Math.min(startPt.x, curPt.x),
        y: Math.min(startPt.y, curPt.y),
        w: Math.abs(curPt.x - startPt.x),
        h: Math.abs(curPt.y - startPt.y),
      });
    };

    const onUp = (ev: PointerEvent) => {
      interactionModeRef.current = "idle";
      if (!dragged) {
        selectComponent(null);
      } else {
        const curPt = clientPointToFrameCoords({ clientX: ev.clientX, clientY: ev.clientY, frameRect, zoom });
        const box = {
          x: Math.min(startPt.x, curPt.x),
          y: Math.min(startPt.y, curPt.y),
          w: Math.abs(curPt.x - startPt.x),
          h: Math.abs(curPt.y - startPt.y),
        };
        const hits = components
          .filter((c) => c.parentId === null && !c.props.hidden)
          .filter((c) => {
            const rp = resolveProps(c, platform);
            return !(
              rp.x + rp.w < box.x ||
              box.x + box.w < rp.x ||
              rp.y + rp.h < box.y ||
              box.y + box.h < rp.y
            );
          })
          .map((c) => c.id);
        useEditorStore.setState({ selectedIds: hits });
      }
      setMarqueeRect(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom(zoom + delta);
    }
  };

  const renderCanvasNode = (node: TreeNode, platform: Platform, inFlowParent: boolean): React.ReactNode => {
    const cmp = node.component;
    const rp = resolveProps(cmp, platform);
    if (rp.hidden) return null;

    const isSel = selectedIds.includes(cmp.id);
    const hasOverride = Boolean(cmp.overrides[platform] && Object.keys(cmp.overrides[platform] ?? {}).length > 0);
    const isTextEditable =
      cmp.type === "text" ||
      cmp.type === "heading" ||
      cmp.type === "button" ||
      cmp.type === "appbar" ||
      cmp.type === "payment";

    const parentHasAutoLayout =
      isContainerType(cmp.type) &&
      (rp.autoLayout === "horizontal" || rp.autoLayout === "vertical" || rp.autoLayout === "grid" || cmp.type === "grid");

    const childElements = node.children.map((ch) => renderCanvasNode(ch, platform, parentHasAutoLayout));

    const stylePos: React.CSSProperties = inFlowParent
      ? {
          position: "relative",
          width: rp.responsive === "fill" ? "100%" : rp.w,
          height: rp.h,
          flexShrink: 0,
        }
      : {
          position: "absolute",
          left: rp.x,
          top: rp.y,
          width: rp.w,
          height: rp.h,
        };

    const renderedInner = (
      <MobileComponentRenderer
        component={cmp}
        platform={platform}
        primaryColor={app.theme.primary}
        showEditorPlaceholders
        childrenContent={childElements}
      />
    );

    return (
      <ContextMenu key={cmp.id}>
        <ContextMenuTrigger asChild>
          <div
            onPointerDown={(e) => startPointerDrag(e, cmp, "move")}
            onClick={(e) => {
              if (panMode || spacePressed) return;
              e.stopPropagation();
              selectComponent(cmp.id, e.shiftKey);
            }}
            onDoubleClick={(e) => {
              if (!isTextEditable || cmp.locked) return;
              e.stopPropagation();
              setEditingTextId(cmp.id);
              setEditingTextVal(rp.text ?? cmp.name);
            }}
            style={stylePos}
            className={cn(
              "group select-none",
              panMode || spacePressed ? "cursor-grab" : cmp.locked ? "cursor-not-allowed" : "cursor-move",
              isSel && "ring-2 ring-[#A78BFA] ring-offset-1 ring-offset-transparent z-20",
            )}
          >
            {editingTextId === cmp.id ? (
              <input
                value={editingTextVal}
                onChange={(e) => setEditingTextVal(e.target.value)}
                onBlur={() => {
                  updateComponentProps(cmp.id, { text: editingTextVal });
                  setEditingTextId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    updateComponentProps(cmp.id, { text: editingTextVal });
                    setEditingTextId(null);
                  }
                  if (e.key === "Escape") setEditingTextId(null);
                }}
                autoFocus
                className="w-full h-full px-2 text-xs bg-background text-foreground border border-primary rounded outline-none"
              />
            ) : isContainerType(cmp.type) ? (
              <DroppableContainerOverlay id={`container:${cmp.id}`}>
                {renderedInner}
              </DroppableContainerOverlay>
            ) : (
              renderedInner
            )}

            {isSel && editingTextId !== cmp.id && (
              <>
                <div className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-primary text-primary-foreground text-[9px] font-mono tabular-nums whitespace-nowrap flex items-center gap-1 pointer-events-none shadow-sm">
                  <span>{cmp.name}</span>
                  <span>
                    {liveResizeSize?.id === cmp.id ? `${liveResizeSize.w}×${liveResizeSize.h}` : `${rp.w}×${rp.h}`}
                  </span>
                  {hasOverride && <span>• {platform}</span>}
                </div>
                {!cmp.locked &&
                  RESIZE_HANDLES.map((h) => (
                    <div
                      key={h.id}
                      onPointerDown={(e) => startPointerDrag(e, cmp, "resize", h.id)}
                      className={cn(
                        "absolute h-2.5 w-2.5 rounded-[2px] bg-white border-2 border-primary z-30 shadow-xs",
                        h.className,
                        h.cursor,
                      )}
                      aria-label={`Resize ${h.id}`}
                    />
                  ))}
              </>
            )}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-52 text-xs">
          {isTextEditable && !cmp.locked && (
            <ContextMenuItem
              onClick={() => {
                setEditingTextId(cmp.id);
                setEditingTextVal(rp.text ?? cmp.name);
              }}
            >
              <Pencil className="mr-2 h-3.5 w-3.5" /> Edit text
            </ContextMenuItem>
          )}
          <ContextMenuItem
            onClick={() => {
              const nextName = window.prompt("Rename component", cmp.name);
              if (nextName && nextName.trim()) updateComponentMeta(cmp.id, { name: nextName.trim() });
            }}
          >
            Rename
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={copySelected}>Copy</ContextMenuItem>
          <ContextMenuItem onClick={cutSelected}>
            <Scissors className="mr-2 h-3.5 w-3.5" /> Cut
          </ContextMenuItem>
          <ContextMenuItem onClick={pasteClipboard}>Paste</ContextMenuItem>
          <ContextMenuItem onClick={duplicateSelected}>
            <Copy className="mr-2 h-3.5 w-3.5" /> Duplicate
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuSub>
            <ContextMenuSubTrigger>Wrap in layout</ContextMenuSubTrigger>
            <ContextMenuSubContent className="text-xs">
              <ContextMenuItem onClick={() => wrapSelectedIn("column")}>Wrap in Column</ContextMenuItem>
              <ContextMenuItem onClick={() => wrapSelectedIn("row")}>Wrap in Row</ContextMenuItem>
              <ContextMenuItem onClick={() => wrapSelectedIn("container")}>Wrap in Container</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          {selectedIds.length >= 2 && (
            <ContextMenuItem onClick={groupSelected}>
              <FolderPlus className="mr-2 h-3.5 w-3.5" /> Group selection
            </ContextMenuItem>
          )}
          {isContainerType(cmp.type) && (
            <ContextMenuItem onClick={ungroupSelected}>
              <Ungroup className="mr-2 h-3.5 w-3.5" /> Ungroup
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => updateComponentMeta(cmp.id, { locked: !cmp.locked })}>
            {cmp.locked ? <Unlock className="mr-2 h-3.5 w-3.5" /> : <Lock className="mr-2 h-3.5 w-3.5" />}
            {cmp.locked ? "Unlock" : "Lock"}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => updateComponentProps(cmp.id, { hidden: true })}>
            <EyeOff className="mr-2 h-3.5 w-3.5" /> Hide
          </ContextMenuItem>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Arrange layer</ContextMenuSubTrigger>
            <ContextMenuSubContent className="text-xs">
              <ContextMenuItem onClick={() => reorderLayer(cmp.id, "front")}>Bring to front</ContextMenuItem>
              <ContextMenuItem onClick={() => reorderLayer(cmp.id, "up")}>Bring forward</ContextMenuItem>
              <ContextMenuItem onClick={() => reorderLayer(cmp.id, "down")}>Send backward</ContextMenuItem>
              <ContextMenuItem onClick={() => reorderLayer(cmp.id, "back")}>Send to back</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuItem onClick={() => resetComponentStyles(cmp.id)}>
            <RotateCcw className="mr-2 h-3.5 w-3.5" /> Reset styles
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem className="text-destructive" onClick={deleteSelected}>
            <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    );
  };

  const renderDeviceFrame = (platform: Platform) => {
    const isIos = platform === "ios";
    const label = isIos ? "iOS · SwiftUI" : "Android · Material 3";
    const isDarkApp = app.theme.mode === "dark";

    return (
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
          {isIos ? (
            <TabletSmartphone className="h-3.5 w-3.5 text-ios" />
          ) : (
            <Smartphone className="h-3.5 w-3.5 text-android" />
          )}
          <span>{label}</span>
          <span className="text-[10px] opacity-70 tabular-nums">
            {frameW}×{frameH}
          </span>
        </div>

        {/* Dedicated Bezel Frame keeps Status Bar & Dynamic Island outside AppBar y=0 */}
        <div
          className={cn(
            "border-2 border-border shadow-2xl overflow-hidden flex flex-col select-none",
            isIos ? "rounded-[34px]" : "rounded-[22px]",
            isDarkApp ? "app-dark bg-[var(--app-bg)]" : "app-light bg-[var(--app-bg)]",
          )}
        >
          {/* Non-overlapping Native Status Bar */}
          {isIos ? (
            <div className="h-9 px-5 flex items-center justify-between bg-[var(--app-surface)] text-[var(--app-fg)] text-[10px] font-semibold shrink-0 relative border-b border-[var(--app-border)]/40">
              <span>9:41</span>
              <div className="w-24 h-5 rounded-full bg-black border border-zinc-800" aria-hidden="true" />
              <span className="font-mono text-[9px] opacity-75">5G · 100%</span>
            </div>
          ) : (
            <div className="h-6 px-4 flex items-center justify-between bg-[var(--app-surface)] text-[var(--app-fg)] text-[10px] shrink-0 border-b border-[var(--app-border)]/40">
              <span className="font-medium">12:00</span>
              <div className="w-2.5 h-2.5 rounded-full bg-black/80 border border-zinc-700" aria-hidden="true" />
              <span className="font-mono text-[9px] opacity-75">LTE · 100%</span>
            </div>
          )}

          <DroppableFrame
            id={`frame-${platform}`}
            frameRef={(el) => {
              frameRefs.current[platform] = el;
            }}
            onPointerDown={(e) => handleFrameEmptyPointerDown(e, platform)}
            style={{ width: frameW, height: frameH }}
            className="relative overflow-hidden transition-colors"
          >
            {guides.v.map((vx, i) => (
              <div key={`v${i}`} style={{ left: vx }} className="absolute inset-y-0 border-l border-primary z-40 pointer-events-none" />
            ))}
            {guides.h.map((hy, i) => (
              <div key={`h${i}`} style={{ top: hy }} className="absolute inset-x-0 border-t border-primary z-40 pointer-events-none" />
            ))}

            {marqueeRect && marqueeRect.platform === platform && (
              <div
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h,
                }}
                className="absolute border border-primary bg-primary/15 z-50 pointer-events-none"
              />
            )}

            {treeNodes.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
                <p className="text-xs font-medium text-[var(--app-muted)]">Screen is empty</p>
                <p className="text-[11px] text-[var(--app-muted)] opacity-75 mt-1">
                  Click or drag any component from the left library to start building.
                </p>
              </div>
            ) : (
              treeNodes.map((node) => renderCanvasNode(node, platform, false))
            )}
          </DroppableFrame>

          {/* Non-overlapping Home Indicator strip on iOS */}
          {isIos && (
            <div className="h-4 flex items-center justify-center bg-[var(--app-bg)] shrink-0">
              <div className="w-24 h-1 rounded-full bg-[var(--app-fg)]/25" />
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderLeftPanelContent = () => {
    if (activeTool === "components" || activeTool === "select") {
      const filtered = componentDefs.filter((d) =>
        compSearch.trim() ? `${d.label} ${d.category}`.toLowerCase().includes(compSearch.toLowerCase()) : true,
      );
      const favDefs = favoriteTypes.map((t) => componentDefs.find((d) => d.type === t)).filter((d): d is ComponentDef => Boolean(d));
      const recDefs = recentTypes.map((t) => componentDefs.find((d) => d.type === t)).filter((d): d is ComponentDef => Boolean(d));

      const quickInsertComponent = (type: ComponentType) => {
        const created = addComponent(type, undefined, null);
        if (created) {
          recordRecentType(type);
          toast.success(`Added ${created.name}`);
        }
      };

      return (
        <div className="flex flex-col h-full">
          <div className="p-2.5 border-b border-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Components</span>
              <span className="text-[10px] font-mono text-muted-foreground">{componentDefs.length} items</span>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={compSearch}
                onChange={(e) => setCompSearch(e.target.value)}
                placeholder="Search components..."
                className="h-7 pl-8 pr-7 text-xs"
              />
              {compSearch && (
                <button
                  type="button"
                  onClick={() => setCompSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear component search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto thin-scroll p-2.5 space-y-3.5">
            {!compSearch && favDefs.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400">Favorites</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {favDefs.map((def) => (
                    <DraggablePaletteTile
                      key={`fav-${def.type}`}
                      def={def}
                      isFavorite
                      onToggleFavorite={toggleFavoriteType}
                      onQuickAdd={() => quickInsertComponent(def.type)}
                    />
                  ))}
                </div>
              </div>
            )}

            {!compSearch && recDefs.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Recently Used</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {recDefs.map((def) => (
                    <DraggablePaletteTile
                      key={`rec-${def.type}`}
                      def={def}
                      isFavorite={favoriteTypes.includes(def.type)}
                      onToggleFavorite={toggleFavoriteType}
                      onQuickAdd={() => quickInsertComponent(def.type)}
                    />
                  ))}
                </div>
              </div>
            )}

            {filtered.length === 0 && (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No components match &ldquo;{compSearch}&rdquo;
              </div>
            )}

            {componentCategories.map((cat) => {
              const items = filtered.filter((i) => i.category === cat);
              if (items.length === 0) return null;
              const isCatCollapsed = collapsedCats[cat] === true && !compSearch;
              return (
                <div key={cat} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setCollapsedCats((prev) => ({ ...prev, [cat]: !prev[cat] }))}
                    className="w-full flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground"
                  >
                    <span>{cat} ({items.length})</span>
                    {isCatCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                  {!isCatCollapsed && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {items.map((def) => (
                        <DraggablePaletteTile
                          key={def.type}
                          def={def}
                          isFavorite={favoriteTypes.includes(def.type)}
                          onToggleFavorite={toggleFavoriteType}
                          onQuickAdd={() => quickInsertComponent(def.type)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeTool === "screens") {
      return (
        <div className="p-3 space-y-3 overflow-y-auto thin-scroll h-full">
          <div className="eyebrow">Screens ({app.screens.length})</div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newScreenName.trim()) return;
              addScreen(newScreenName.trim());
              setNewScreenName("");
            }}
            className="flex gap-1.5"
          >
            <Input
              value={newScreenName}
              onChange={(e) => setNewScreenName(e.target.value)}
              placeholder="New screen name"
              className="h-7 text-xs"
            />
            <Button type="submit" size="icon" className="h-7 w-7 shrink-0">
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </form>

          <div className="space-y-1">
            {app.screens.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer",
                  s.id === screen?.id ? "border-primary bg-primary/10 font-medium" : "border-border bg-card hover:bg-hover",
                )}
                onClick={() => setActiveScreen(s.id)}
              >
                <span className="truncate">{s.name}</span>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-mono text-muted-foreground">{s.components.length}</span>
                  {app.screens.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteScreen(s.id);
                      }}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activeTool === "layers") {
      const containerCandidates = components.filter((c) => isContainerType(c.type));
      return (
        <div className="p-3 space-y-2.5 overflow-y-auto thin-scroll h-full">
          <div className="flex items-center justify-between">
            <div className="eyebrow">Layer Tree · {screen?.name}</div>
            {selectedIds.length >= 2 && (
              <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={groupSelected}>
                Group
              </Button>
            )}
          </div>
          <div className="space-y-1">
            {flatTree.map(({ component: cmp, depth }) => {
              const isSel = selectedIds.includes(cmp.id);
              const hidden = cmp.props.hidden === true;
              return (
                <div
                  key={cmp.id}
                  onClick={(e) => selectComponent(cmp.id, e.shiftKey)}
                  style={{ paddingLeft: `${8 + depth * 14}px` }}
                  className={cn(
                    "pr-2 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-1 cursor-pointer",
                    isSel ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-hover",
                  )}
                >
                  <span className="truncate flex-1">
                    {isContainerType(cmp.type) ? "▣ " : "• "}
                    {cmp.name}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button type="button" onClick={(e) => { e.stopPropagation(); reorderLayer(cmp.id, "up"); }} className="p-0.5 hover:text-primary" title="Move up">
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); reorderLayer(cmp.id, "down"); }} className="p-0.5 hover:text-primary" title="Move down">
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateComponentMeta(cmp.id, { locked: !cmp.locked });
                      }}
                      className="p-0.5 hover:text-primary"
                      title={cmp.locked ? "Unlock" : "Lock"}
                    >
                      {cmp.locked ? <Lock className="h-3 w-3 text-warning" /> : <Unlock className="h-3 w-3 opacity-60" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateComponentProps(cmp.id, { hidden: !hidden });
                      }}
                      className="p-0.5 hover:text-primary"
                      title={hidden ? "Show" : "Hide"}
                    >
                      {hidden ? <EyeOff className="h-3 w-3 opacity-60" /> : <Eye className="h-3 w-3 opacity-60" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {selected && containerCandidates.length > 0 && (
            <div className="pt-2 border-t border-border space-y-1 text-xs">
              <Label className="text-[10px] font-mono text-muted-foreground">Parent container</Label>
              <select
                value={selected.parentId ?? ""}
                onChange={(e) => reparent(selected.id, e.target.value || null)}
                className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
              >
                <option value="">Screen Root</option>
                {containerCandidates
                  .filter((c) => c.id !== selected.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      );
    }

    if (activeTool === "assets") {
      return (
        <div className="p-3 space-y-3 overflow-y-auto thin-scroll h-full text-xs">
          <div className="flex items-center justify-between">
            <div className="eyebrow">IndexedDB Assets</div>
            <input
              ref={assetInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const saved = await uploadAsset(file);
                toast.success(`Stored "${saved.name}" in IndexedDB`);
              }}
            />
            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 gap-1" onClick={() => assetInputRef.current?.click()}>
              <Upload className="h-3 w-3" /> Upload
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">Click an asset to insert or bind it to the selected Image.</p>
          <div className="grid grid-cols-2 gap-2">
            {assets.map((a) => (
              <div key={a.id} className="rounded-lg border border-border bg-card p-1.5 space-y-1.5 group relative">
                <button
                  type="button"
                  onClick={() => {
                    if (selected?.type === "image") {
                      updateComponentProps(selected.id, { src: a.dataUrl, assetId: a.id });
                      toast.success(`Bound ${a.name} to ${selected.name}`);
                    } else {
                      addComponent("image", undefined, null, { src: a.dataUrl, assetId: a.id });
                      toast.success(`Inserted ${a.name}`);
                    }
                  }}
                  className="w-full text-left space-y-1"
                >
                  <div className="h-14 rounded overflow-hidden bg-subtle flex items-center justify-center">
                    <img src={a.dataUrl} alt={a.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="text-[10px] font-medium truncate">{a.name}</div>
                </button>
                <button
                  type="button"
                  onClick={() => void removeAsset(a.id)}
                  className="absolute top-2 right-2 h-5 w-5 rounded bg-background/80 text-muted-foreground hover:text-destructive hidden group-hover:flex items-center justify-center"
                  aria-label={`Delete ${a.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activeTool === "design-system") {
      return (
        <div className="p-3 space-y-4 overflow-y-auto thin-scroll h-full text-xs">
          <div className="eyebrow">Design System</div>
          <div className="space-y-1.5">
            <Label className="text-xs">App theme mode</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {(["dark", "light"] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={app.theme.mode === m ? "default" : "outline"}
                  className="capitalize text-xs h-7"
                  onClick={() => updateTheme({ mode: m })}
                >
                  {m}
                </Button>
              ))}
            </div>
          </div>
          <ColorPickerField
            label="Primary brand color"
            value={app.theme.primary}
            fallbackColor="#8B5CF6"
            onChangeLive={(next) => {
              if (next && next !== "transparent") updateTheme({ primary: next });
            }}
            onBeginTransaction={beginTransaction}
            onCommitTransaction={commitTransaction}
          />
          <div className="pt-2 border-t border-border space-y-1">
            <div className="eyebrow">History ({pastCount})</div>
            {recentHistory.slice(-4).reverse().map((h) => (
              <div key={h.id} className="text-[11px] font-mono text-muted-foreground truncate">
                • {h.label} ({h.patches.length} ops)
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activeTool === "variables") {
      return (
        <div className="p-3 space-y-3 overflow-y-auto thin-scroll h-full text-xs">
          <div className="eyebrow">App Variables ({app.variables.length})</div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!varName.trim()) return;
              addVariable(varName.trim(), "string", varValue);
              setVarName("");
              setVarValue("");
            }}
            className="space-y-1.5"
          >
            <Input value={varName} onChange={(e) => setVarName(e.target.value)} placeholder="Variable name" className="h-7 text-xs" />
            <div className="flex gap-1.5">
              <Input value={varValue} onChange={(e) => setVarValue(e.target.value)} placeholder="Default value" className="h-7 text-xs" />
              <Button type="submit" size="sm" className="h-7 text-xs">Add</Button>
            </div>
          </form>
          <div className="space-y-1">
            {app.variables.map((v) => (
              <div key={v.id} className="p-2 rounded-lg border border-border bg-card flex items-center justify-between">
                <span className="font-mono font-medium">{v.name}</span>
                <span className="font-mono text-muted-foreground">{v.value}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="p-3 space-y-3 text-xs">
        <div className="eyebrow capitalize">{activeTool}</div>
        <p className="text-muted-foreground">Open the dedicated workspace view or inspect local items.</p>
        <Button size="sm" variant="outline" className="w-full justify-between" asChild>
          <Link href={`/studio/${projectId}/database`}>
            Open Database <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    );
  };

  const CanvasStage = (
    <main
      onPointerDown={handleCanvasBackdropPointerDown}
      onWheel={handleCanvasWheel}
      className={cn(
        "flex-1 min-w-0 min-h-0 relative bg-[var(--canvas-bg,var(--background))] overflow-auto flex flex-col",
        showGrid && "dot-grid",
        (panMode || spacePressed) && "cursor-grab active:cursor-grabbing",
      )}
    >
      <div className="h-11 px-3 border-b border-border/70 bg-surface/90 backdrop-blur flex items-center justify-between gap-2 shrink-0 sticky top-0 z-10">
        <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll">
          <Button
            variant={leftCollapsed ? "ghost" : "secondary"}
            size="icon"
            className="hidden lg:inline-flex h-7 w-7 shrink-0"
            onClick={() => setLeftCollapsed(!leftCollapsed)}
            title={leftCollapsed ? "Show left sidebar" : "Hide left sidebar"}
            aria-label={leftCollapsed ? "Show left sidebar" : "Hide left sidebar"}
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </Button>
          {app.screens.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveScreen(s.id)}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap",
                s.id === screen?.id ? "bg-hover text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-xs shrink-0">
          <Button
            size="icon"
            variant={panMode ? "secondary" : "ghost"}
            className="h-7 w-7"
            onClick={() => setPanMode(!panMode)}
            title="Pan canvas (or hold Space + Drag)"
          >
            <Hand className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant={showGrid ? "secondary" : "ghost"}
            className="h-7 w-7"
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle canvas grid"
          >
            <Grid className="h-3.5 w-3.5" />
          </Button>
          <select
            value={devicePreset}
            onChange={(e) => setDevicePreset(e.target.value as "pixel-9" | "iphone-16" | "tablet")}
            className="h-7 rounded border border-border bg-background px-2 text-[11px]"
            aria-label="Device preset"
          >
            <option value="pixel-9">Phone (360×720)</option>
            <option value="iphone-16">iPhone 16</option>
            <option value="tablet">Tablet (540×720)</option>
          </select>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px] px-2 hidden sm:inline-flex"
            onClick={() => setOrientation(orientation === "portrait" ? "landscape" : "portrait")}
          >
            {orientation === "portrait" ? "Portrait" : "Landscape"}
          </Button>
          <Button
            size="sm"
            variant={snapToGrid ? "secondary" : "ghost"}
            className="h-7 text-[11px] px-2"
            onClick={() => setSnapToGrid(!snapToGrid)}
            title="Hold Alt while dragging to bypass snapping"
          >
            Snap
          </Button>
          <Button
            variant={rightCollapsed ? "ghost" : "secondary"}
            size="icon"
            className="hidden lg:inline-flex h-7 w-7 shrink-0"
            onClick={() => setRightCollapsed(!rightCollapsed)}
            title={rightCollapsed ? "Show right inspector" : "Hide right inspector"}
            aria-label={rightCollapsed ? "Show right inspector" : "Hide right inspector"}
          >
            <PanelRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 p-8 flex items-start justify-center min-w-max">
        <div
          style={{
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
            transformOrigin: "top center",
          }}
          className="flex items-start gap-10"
        >
          {(platformView === "both" || platformView === "android") && renderDeviceFrame("android")}
          {(platformView === "both" || platformView === "ios") && renderDeviceFrame("ios")}
        </div>
      </div>

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 rounded-full border border-border bg-surface/95 backdrop-blur px-3 py-1 flex items-center gap-1.5 shadow-lg">
        <button type="button" onClick={() => setZoom(zoom - 0.1)} aria-label="Zoom out" className="p-1 hover:text-primary">
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <select
          value={String(zoom)}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="bg-transparent text-[11px] font-mono tabular-nums text-center focus:outline-none cursor-pointer"
          aria-label="Zoom percentage"
        >
          {!ZOOM_PRESETS.some((z) => Math.abs(z - zoom) < 0.01) && (
            <option value={String(zoom)}>{Math.round(zoom * 100)}%</option>
          )}
          {ZOOM_PRESETS.map((z) => (
            <option key={z} value={String(z)} className="bg-surface text-foreground">
              {Math.round(z * 100)}%
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setZoom(zoom + 0.1)} aria-label="Zoom in" className="p-1 hover:text-primary">
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(0.85);
            setPanOffset({ x: 0, y: 0 });
          }}
          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-hover inline-flex items-center gap-1"
          title="Fit canvas (F)"
        >
          <Maximize2 className="h-2.5 w-2.5" /> Fit
        </button>
      </div>
    </main>
  );

  return (
    <DndContext sensors={sensors} onDragStart={handleDndStart} onDragEnd={handleDndEnd}>
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="lg:hidden px-3 py-1.5 border-b border-border bg-surface flex gap-1">
          {(["canvas", "library", "inspector"] as const).map((tab) => (
            <Button
              key={tab}
              size="sm"
              variant={mobilePanel === tab ? "default" : "ghost"}
              className="flex-1 h-7 text-xs capitalize"
              onClick={() => setMobilePanel(tab)}
            >
              {tab}
            </Button>
          ))}
        </div>

        <div className="flex-1 min-h-0 flex">
          <aside className="hidden sm:flex w-12 border-r border-border bg-surface flex-col items-center py-2 gap-1 shrink-0">
            {railTools.map((t) => {
              const Icon = t.icon;
              const active = activeTool === t.id;
              if (t.route) {
                return (
                  <Link
                    key={t.id}
                    href={`/studio/${projectId}/${t.route}`}
                    title={t.label}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-hover transition-colors"
                  >
                    <Icon className="h-4 w-4" />
                  </Link>
                );
              }
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={() => {
                    if (t.id === "ai") {
                      setAiDrawerOpen(true);
                    } else {
                      setLeftCollapsed(false);
                      setActiveTool(t.id);
                    }
                  }}
                  className={cn(
                    "h-8 w-8 rounded-lg flex items-center justify-center transition-colors",
                    active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-hover",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </aside>

          <div className="hidden lg:flex flex-1 min-w-0 min-h-0">
            <ResizablePanelGroup orientation="horizontal">
              {!leftCollapsed && (
                <>
                  <ResizablePanel id="vb-left-panel" defaultSize="20%" minSize="220px" maxSize="34%" className="bg-surface min-w-0">
                    {renderLeftPanelContent()}
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                </>
              )}

              <ResizablePanel id="vb-canvas-panel" minSize="30%" className="min-w-0 flex flex-col">
                {CanvasStage}
              </ResizablePanel>

              {!rightCollapsed && (
                <>
                  <ResizableHandle withHandle />
                  <ResizablePanel id="vb-right-panel" defaultSize="24%" minSize="260px" maxSize="40%" className="bg-surface min-w-0">
                    <PropertiesInspector
                      projectId={projectId}
                      app={app}
                      screenId={screen?.id ?? app.initialScreenId}
                      selectedComponents={selectedComponents}
                      editScope={editScope}
                      inspectorTab={inspectorTab}
                      setEditScope={setEditScope}
                      setInspectorTab={setInspectorTab}
                      updateComponentProps={updateComponentProps}
                      updateMultipleComponentProps={updateMultipleComponentProps}
                      updateComponentMeta={updateComponentMeta}
                      resetComponentOverride={resetComponentOverride}
                      clearComponentOverrides={clearComponentOverrides}
                      resetComponentStyles={resetComponentStyles}
                      copyComponentStyle={copyComponentStyle}
                      setComponentAction={setComponentAction}
                      setComponentBinding={setComponentBinding}
                      beginTransaction={beginTransaction}
                      commitTransaction={commitTransaction}
                      setAiDrawerOpen={setAiDrawerOpen}
                    />
                  </ResizablePanel>
                </>
              )}
            </ResizablePanelGroup>
          </div>

          <div className="flex lg:hidden flex-1 min-w-0 min-h-0">
            {mobilePanel === "library" && <aside className="w-full bg-surface">{renderLeftPanelContent()}</aside>}
            {mobilePanel === "canvas" && CanvasStage}
            {mobilePanel === "inspector" && (
              <aside className="w-full bg-surface">
                <PropertiesInspector
                  projectId={projectId}
                  app={app}
                  screenId={screen?.id ?? app.initialScreenId}
                  selectedComponents={selectedComponents}
                  editScope={editScope}
                  inspectorTab={inspectorTab}
                  setEditScope={setEditScope}
                  setInspectorTab={setInspectorTab}
                  updateComponentProps={updateComponentProps}
                  updateMultipleComponentProps={updateMultipleComponentProps}
                  updateComponentMeta={updateComponentMeta}
                  resetComponentOverride={resetComponentOverride}
                  clearComponentOverrides={clearComponentOverrides}
                  resetComponentStyles={resetComponentStyles}
                  copyComponentStyle={copyComponentStyle}
                  setComponentAction={setComponentAction}
                  setComponentBinding={setComponentBinding}
                  beginTransaction={beginTransaction}
                  commitTransaction={commitTransaction}
                  setAiDrawerOpen={setAiDrawerOpen}
                />
              </aside>
            )}
          </div>
        </div>
      </div>

      <DragOverlay>
        {activeDndLabel && (
          <div className="px-3 py-1.5 rounded-lg border border-primary bg-surface text-xs font-medium shadow-xl">
            + {activeDndLabel}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
