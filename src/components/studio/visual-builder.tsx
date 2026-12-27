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
import { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  Box,
  ChevronRight,
  Copy,
  Database,
  Eye,
  EyeOff,
  FolderPlus,
  Hand,
  Hash,
  ImageIcon,
  Layers,
  Lock,
  MousePointer,
  Palette,
  PanelLeft,
  PanelRight,
  Plug,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  TabletSmartphone,
  Trash2,
  Ungroup,
  Unlock,
  Upload,
  Webhook,
  Workflow,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { MobileComponentRenderer } from "@/components/common/app-renderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { componentCategories, componentDefs, type ComponentDef } from "@/config/components";
import { isOverridden, resolveProps, SCREEN_H, SCREEN_W, snapRect } from "@/features/editor/ops";
import { buildComponentTree, flattenTree, isContainerType, type TreeNode } from "@/features/editor/tree";
import { cn } from "@/lib/utils";
import { useAssetsStore } from "@/stores/assets-store";
import { useAIStore } from "@/stores/ai-store";
import { type InspectorTab, type LeftRailTool, useEditorStore } from "@/stores/editor-store";
import type { ActionEvent, AppComponent, BindingKind, ComponentType, Platform, PropKey } from "@/types";
import { isTypingTarget } from "@/utils/misc";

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
  onQuickAdd,
}: {
  def: ComponentDef;
  onQuickAdd: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${def.type}`,
    data: { kind: "palette", type: def.type, label: def.label },
  });
  const Icon = def.icon;

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      onClick={onQuickAdd}
      className={cn(
        "p-2 rounded-lg border border-border bg-card hover:bg-hover hover:border-primary/40 text-left flex flex-col gap-1.5 transition-colors cursor-grab active:cursor-grabbing",
        isDragging && "opacity-45",
      )}
      title={`Click or drag to add ${def.label}`}
    >
      <Icon className="h-3.5 w-3.5 text-primary" />
      <span className="text-[11px] font-medium truncate w-full">{def.label}</span>
    </button>
  );
}

function DroppableFrame({
  id,
  children,
  className,
  style,
  onClick,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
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

  const {
    app,
    activeScreenId,
    selectedIds,
    platformView,
    editScope,
    activeTool,
    inspectorTab,
    zoom,
    orientation,
    devicePreset,
    snapToGrid,
    gridSize,
    past,
    setActiveScreen,
    selectComponent,
    setEditScope,
    setActiveTool,
    setInspectorTab,
    setZoom,
    setOrientation,
    setDevicePreset,
    setSnapToGrid,
    setAiDrawerOpen,
    beginTransaction,
    commitTransaction,
    addComponent,
    addScreen,
    deleteScreen,
    updateComponentProps,
    updateComponentMeta,
    reparent,
    groupSelected,
    ungroupSelected,
    setComponentAction,
    setComponentBinding,
    resetComponentOverride,
    clearComponentOverrides,
    copyComponentStyle,
    deleteSelected,
    duplicateSelected,
    copySelected,
    pasteClipboard,
    reorderLayer,
    updateTheme,
    addVariable,
  } = useEditorStore();

  const { assets, loaded: assetsLoaded, loadAssets, uploadAsset, removeAsset } = useAssetsStore();
  const assetInputRef = useRef<HTMLInputElement | null>(null);

  const [compSearch, setCompSearch] = useState("");
  const [newScreenName, setNewScreenName] = useState("");
  const [varName, setVarName] = useState("");
  const [varValue, setVarValue] = useState("");
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [mobilePanel, setMobilePanel] = useState<"canvas" | "library" | "inspector">("canvas");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [panMode, setPanMode] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextVal, setEditingTextVal] = useState("");
  const [activeDndLabel, setActiveDndLabel] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const dragStartRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    mode: "move" | "resize";
    origW: number;
    origH: number;
  } | null>(null);

  const panStartRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    if (!assetsLoaded) {
      void loadAssets();
    }
  }, [assetsLoaded, loadAssets]);

  // Arrow-key nudge & Ctrl+G group shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || !app || !activeScreenId) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }
      if (selectedIds.length === 0) return;
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const scr = app.screens.find((s) => s.id === activeScreenId);
      const target = scr?.components.find((c) => c.id === selectedIds[0]);
      if (!target || target.locked) return;
      e.preventDefault();
      const step = e.shiftKey ? 8 : 1;
      const rp = resolveProps(target, editScope === "ios" ? "ios" : "android");
      if (e.key === "ArrowUp") updateComponentProps(target.id, { y: rp.y - step });
      if (e.key === "ArrowDown") updateComponentProps(target.id, { y: rp.y + step });
      if (e.key === "ArrowLeft") updateComponentProps(target.id, { x: rp.x - step });
      if (e.key === "ArrowRight") updateComponentProps(target.id, { x: rp.x + step });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [app, activeScreenId, selectedIds, editScope, updateComponentProps, groupSelected, ungroupSelected]);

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
  const selected = components.find((c) => c.id === selectedIds[0]) ?? null;

  const frameW = devicePreset === "tablet" ? 540 : orientation === "landscape" ? SCREEN_H : SCREEN_W;
  const frameH = devicePreset === "tablet" ? 720 : orientation === "landscape" ? SCREEN_W : SCREEN_H;

  const handleDndStart = (e: DragStartEvent) => {
    const data = e.active.data.current as { label?: string } | undefined;
    setActiveDndLabel(data?.label ?? "Component");
  };

  const handleDndEnd = (e: DragEndEvent) => {
    setActiveDndLabel(null);
    const data = e.active.data.current as { kind?: string; type?: ComponentType } | undefined;
    if (data?.kind === "palette" && data.type && e.over) {
      const overId = String(e.over.id);
      const isFrameDrop = overId === "frame-android" || overId === "frame-ios";
      const parentId = overId.startsWith("container:") ? overId.replace("container:", "") : null;
      const offset = (components.length % 5) * 44;
      addComponent(data.type, isFrameDrop ? { x: 24, y: 84 + offset } : { x: 8, y: 8 }, parentId);
      toast.success(`Placed ${data.type}`);
    }
  };

  const startPointerDrag = (
    e: React.PointerEvent,
    cmp: AppComponent,
    mode: "move" | "resize",
  ) => {
    if (panMode || cmp.locked || editingTextId === cmp.id) return;
    e.stopPropagation();
    selectComponent(cmp.id, e.shiftKey);
    beginTransaction(mode === "move" ? `Move ${cmp.name}` : `Resize ${cmp.name}`);

    const resolved = resolveProps(cmp, editScope === "ios" ? "ios" : "android");
    dragStartRef.current = {
      id: cmp.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: resolved.x,
      origY: resolved.y,
      origW: resolved.w,
      origH: resolved.h,
      mode,
    };

    const onMove = (ev: PointerEvent) => {
      const d = dragStartRef.current;
      if (!d) return;
      const dx = (ev.clientX - d.startX) / zoom;
      const dy = (ev.clientY - d.startY) / zoom;
      if (d.mode === "move") {
        const raw = { x: d.origX + dx, y: d.origY + dy, w: d.origW, h: d.origH };
        if (snapToGrid) {
          const others = components
            .filter((o) => o.id !== d.id)
            .map((o) => {
              const rp = resolveProps(o, "android");
              return { x: rp.x, y: rp.y, w: rp.w, h: rp.h };
            });
          const snapped = snapRect(raw, others, gridSize);
          setGuides(snapped.guides);
          updateComponentProps(d.id, { x: snapped.x, y: snapped.y }, false);
        } else {
          updateComponentProps(d.id, { x: Math.round(raw.x), y: Math.round(raw.y) }, false);
        }
      } else {
        updateComponentProps(
          d.id,
          {
            w: Math.max(24, Math.round(d.origW + dx)),
            h: Math.max(20, Math.round(d.origH + dy)),
          },
          false,
        );
      }
    };

    const onUp = () => {
      dragStartRef.current = null;
      setGuides({ v: [], h: [] });
      commitTransaction();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startCanvasPan = (e: React.PointerEvent) => {
    if (!panMode) return;
    panStartRef.current = { startX: e.clientX, startY: e.clientY, origX: panOffset.x, origY: panOffset.y };
    const onMove = (ev: PointerEvent) => {
      const p = panStartRef.current;
      if (!p) return;
      setPanOffset({ x: p.origX + (ev.clientX - p.startX), y: p.origY + (ev.clientY - p.startY) });
    };
    const onUp = () => {
      panStartRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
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

    const parentHasAutoLayout = isContainerType(cmp.type) && (rp.autoLayout === "horizontal" || rp.autoLayout === "vertical" || cmp.type === "grid");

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

    return (
      <ContextMenu key={cmp.id}>
        <ContextMenuTrigger asChild>
          <div
            onPointerDown={(e) => startPointerDrag(e, cmp, "move")}
            onClick={(e) => {
              if (panMode) return;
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
              "group",
              panMode ? "cursor-grab" : "cursor-move",
              isSel && "ring-2 ring-primary ring-offset-1 ring-offset-transparent z-20",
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
            ) : (
              <MobileComponentRenderer
                component={cmp}
                platform={platform}
                primaryColor={app.theme.primary}
                childrenContent={childElements}
              />
            )}

            {isSel && editingTextId !== cmp.id && (
              <>
                <div className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-primary text-primary-foreground text-[9px] font-mono whitespace-nowrap flex items-center gap-1 pointer-events-none">
                  <span>{cmp.name}</span>
                  <span>{rp.w}×{rp.h}</span>
                  {hasOverride && <span>• {platform}</span>}
                </div>
                <div
                  onPointerDown={(e) => startPointerDrag(e, cmp, "resize")}
                  className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-xs bg-primary border border-white cursor-nwse-resize"
                />
              </>
            )}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-48 text-xs">
          <ContextMenuItem onClick={duplicateSelected}>
            <Copy className="mr-2 h-3.5 w-3.5" /> Duplicate
          </ContextMenuItem>
          <ContextMenuItem onClick={copySelected}>Copy</ContextMenuItem>
          <ContextMenuItem onClick={pasteClipboard}>Paste</ContextMenuItem>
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
          <ContextMenuItem onClick={() => reorderLayer(cmp.id, "up")}>Bring forward</ContextMenuItem>
          <ContextMenuItem onClick={() => reorderLayer(cmp.id, "down")}>Send backward</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem className="text-destructive" onClick={deleteSelected}>
            <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    );
  };

  const renderDeviceFrame = (platform: Platform) => {
    const label = platform === "android" ? "Android · Material 3" : "iOS · SwiftUI";
    return (
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
          {platform === "android" ? (
            <Smartphone className="h-3.5 w-3.5 text-android" />
          ) : (
            <TabletSmartphone className="h-3.5 w-3.5 text-ios" />
          )}
          <span>{label}</span>
          <span className="text-[10px] opacity-70">{frameW}×{frameH}</span>
        </div>

        <DroppableFrame
          id={`frame-${platform}`}
          onClick={() => {
            if (!panMode) selectComponent(null);
          }}
          style={{ width: frameW, height: frameH }}
          className={cn(
            "relative border-2 border-border shadow-2xl overflow-hidden transition-colors select-none",
            platform === "ios" ? "rounded-[34px]" : "rounded-[22px]",
            app.theme.mode === "dark" ? "app-dark bg-[var(--app-bg)]" : "app-light bg-[var(--app-bg)]",
          )}
        >
          {guides.v.map((vx, i) => (
            <div key={`v${i}`} style={{ left: vx }} className="absolute inset-y-0 border-l border-primary z-40 pointer-events-none" />
          ))}
          {guides.h.map((hy, i) => (
            <div key={`h${i}`} style={{ top: hy }} className="absolute inset-x-0 border-t border-primary z-40 pointer-events-none" />
          ))}

          {platform === "ios" && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-24 h-5 rounded-full bg-black z-30 pointer-events-none" />
          )}

          {treeNodes.map((node) => renderCanvasNode(node, platform, false))}
        </DroppableFrame>
      </div>
    );
  };

  const renderLeftPanelContent = () => {
    if (activeTool === "components" || activeTool === "select") {
      const filtered = componentDefs.filter((d) =>
        compSearch.trim() ? `${d.label} ${d.category}`.toLowerCase().includes(compSearch.toLowerCase()) : true,
      );
      return (
        <div className="flex flex-col h-full">
          <div className="p-2.5 border-b border-border space-y-2">
            <div className="eyebrow">Components (40 · DnD Kit)</div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={compSearch}
                onChange={(e) => setCompSearch(e.target.value)}
                placeholder="Search or drag..."
                className="h-7 pl-8 text-xs"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto thin-scroll p-2.5 space-y-4">
            {componentCategories.map((cat) => {
              const items = filtered.filter((i) => i.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{cat}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {items.map((def) => (
                      <DraggablePaletteTile
                        key={def.type}
                        def={def}
                        onQuickAdd={() => {
                          const containerParent =
                            selected && isContainerType(selected.type) ? selected.id : null;
                          addComponent(def.type, undefined, containerParent);
                          toast.success(`Added ${def.label}`);
                        }}
                      />
                    ))}
                  </div>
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
                      addComponent("image", { x: 24, y: 120 }, null, { src: a.dataUrl, assetId: a.id });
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
          <div className="space-y-1.5">
            <Label className="text-xs">Primary brand color</Label>
            <div className="flex gap-2 items-center">
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="h-8 w-10 rounded border border-border shrink-0"
                    style={{ backgroundColor: app.theme.primary }}
                    aria-label="Pick brand color"
                  />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-3">
                  <HexColorPicker color={app.theme.primary} onChange={(c) => updateTheme({ primary: c })} />
                </PopoverContent>
              </Popover>
              <Input
                value={app.theme.primary}
                onChange={(e) => updateTheme({ primary: e.target.value })}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-border space-y-1">
            <div className="eyebrow">Immer Patch History ({past.length})</div>
            {past.slice(-4).reverse().map((h) => (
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

  const renderInspector = () => {
    if (!selected) {
      return (
        <div className="p-4 text-xs text-muted-foreground space-y-2">
          <div className="eyebrow">Properties</div>
          <p>Select any component on the Android or iOS canvas to inspect and customize shared or platform-specific properties.</p>
          <p className="text-[11px] font-mono opacity-80">Tip: Shift+Click to multi-select, Ctrl+G to group, double-click text to edit inline.</p>
        </div>
      );
    }

    const activePlatform: Platform = editScope === "ios" ? "ios" : "android";
    const resolved = editScope === "shared" ? selected.props : resolveProps(selected, activePlatform);

    const OverrideDot = ({ prop }: { prop: PropKey }) => {
      if (editScope === "shared") return null;
      if (!isOverridden(selected, editScope, prop)) return null;
      return (
        <button
          type="button"
          onClick={() => resetComponentOverride(selected.id, editScope, prop)}
          title={`Reset ${editScope} override to shared value`}
          className="inline-flex items-center gap-1 text-[10px] font-mono text-primary hover:underline ml-auto"
        >
          <RotateCcw className="h-2.5 w-2.5" /> reset
        </button>
      );
    };

    const ColorField = ({ label, prop, val }: { label: string; prop: "background" | "color"; val: string | undefined }) => (
      <div className="space-y-1">
        <div className="flex items-center">
          <Label className="text-[11px]">{label}</Label>
          <OverrideDot prop={prop} />
        </div>
        <div className="flex gap-1.5 items-center">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="h-7 w-7 rounded border border-border shrink-0"
                style={{ backgroundColor: val || "#8B5CF6" }}
                aria-label={`Pick ${label}`}
              />
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3">
              <HexColorPicker color={val || "#8B5CF6"} onChange={(hex) => updateComponentProps(selected.id, { [prop]: hex })} />
            </PopoverContent>
          </Popover>
          <Input
            value={val ?? ""}
            placeholder="Auto"
            onChange={(e) => updateComponentProps(selected.id, { [prop]: e.target.value })}
            className="h-7 text-xs font-mono"
          />
        </div>
      </div>
    );

    return (
      <div className="flex flex-col h-full">
        <div className="p-2.5 border-b border-border bg-subtle space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold truncate">{selected.name}</span>
            <Badge variant="outline" className="text-[10px] font-mono">{selected.type}</Badge>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-background p-0.5 border border-border">
            {(["shared", "android", "ios"] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setEditScope(sc)}
                className={cn(
                  "py-1 rounded text-[11px] font-medium capitalize transition-colors",
                  editScope === sc ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {sc === "ios" ? "iOS" : sc}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="outline"
              className="h-6 text-[10px] px-2 flex-1"
              onClick={() => {
                copyComponentStyle(selected.id, "android", "ios");
                toast.success("Copied Android overrides to iOS");
              }}
            >
              Android → iOS
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-6 text-[10px] px-2 flex-1"
              onClick={() => {
                copyComponentStyle(selected.id, "ios", "android");
                toast.success("Copied iOS overrides to Android");
              }}
            >
              iOS → Android
            </Button>
          </div>
        </div>

        <div className="px-2 pt-2 border-b border-border flex gap-1 overflow-x-auto">
          {(["Design", "Layout", "Actions", "Data", "Advanced"] as InspectorTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setInspectorTab(tab)}
              className={cn(
                "px-2 py-1.5 text-[11px] font-medium border-b-2 transition-colors whitespace-nowrap",
                inspectorTab === tab ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-3.5 text-xs">
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-2 space-y-1.5">
            <div className="text-[10px] font-mono text-primary uppercase">AI Quick Actions</div>
            <div className="flex flex-wrap gap-1">
              {[
                { label: "Improve contrast", prompt: "Improve contrast and accessibility for this component" },
                { label: "Android 12 / iOS 24", prompt: "Set Android radius to 12 and iOS radius to 24" },
                { label: "Add spacing", prompt: "Improve spacing and padding on this component" },
              ].map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => {
                    if (!app) return;
                    setAiDrawerOpen(true);
                    void useAIStore.getState().sendPrompt({
                      prompt: qa.prompt,
                      projectId: projectId || "prj_atelier",
                      app,
                      activeScreenId: screen?.id ?? app.initialScreenId,
                      selectedIds: [selected.id],
                    });
                  }}
                  className="px-2 py-0.5 rounded border border-primary/30 bg-background text-[10px] hover:bg-primary/10 transition-colors"
                >
                  {qa.label}
                </button>
              ))}
            </div>
          </div>

          {inspectorTab === "Design" && (
            <>
              <div className="space-y-1">
                <Label className="text-[11px]">Component name</Label>
                <Input
                  value={selected.name}
                  onChange={(e) => updateComponentMeta(selected.id, { name: e.target.value })}
                  className="h-7 text-xs"
                />
              </div>

              {(selected.type === "text" ||
                selected.type === "heading" ||
                selected.type === "button" ||
                selected.type === "input" ||
                selected.type === "appbar" ||
                selected.type === "payment" ||
                selected.type === "switch" ||
                selected.type === "checkbox") && (
                <div className="space-y-1">
                  <div className="flex items-center">
                    <Label className="text-[11px]">Text</Label>
                    <OverrideDot prop="text" />
                  </div>
                  <Input
                    value={resolved.text ?? ""}
                    onChange={(e) => updateComponentProps(selected.id, { text: e.target.value })}
                    className="h-7 text-xs"
                  />
                </div>
              )}

              <ColorField label="Background" prop="background" val={resolved.background} />
              <ColorField label="Text color" prop="color" val={resolved.color} />

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="flex items-center">
                    <Label className="text-[11px]">Font size</Label>
                    <OverrideDot prop="fontSize" />
                  </div>
                  <Input
                    type="number"
                    value={resolved.fontSize ?? 14}
                    onChange={(e) => updateComponentProps(selected.id, { fontSize: Number(e.target.value) || 14 })}
                    className="h-7 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center">
                    <Label className="text-[11px]">Radius</Label>
                    <OverrideDot prop="radius" />
                  </div>
                  <Input
                    type="number"
                    value={resolved.radius ?? 12}
                    onChange={(e) => updateComponentProps(selected.id, { radius: Number(e.target.value) || 0 })}
                    className="h-7 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Opacity ({resolved.opacity ?? 100}%)</Label>
                  <OverrideDot prop="opacity" />
                </div>
                <Slider
                  value={[resolved.opacity ?? 100]}
                  min={10}
                  max={100}
                  step={5}
                  onValueChange={([val]) => updateComponentProps(selected.id, { opacity: val ?? 100 })}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <Label className="text-[11px]">
                  Hidden {editScope !== "shared" ? `on ${editScope}` : ""}
                </Label>
                <Switch
                  checked={resolved.hidden === true}
                  onCheckedChange={(v) => updateComponentProps(selected.id, { hidden: v })}
                />
              </div>
            </>
          )}

          {inspectorTab === "Layout" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(["x", "y", "w", "h"] as const).map((k) => (
                  <div key={k} className="space-y-1">
                    <Label className="text-[11px] uppercase font-mono">{k}</Label>
                    <Input
                      type="number"
                      value={resolved[k]}
                      onChange={(e) => updateComponentProps(selected.id, { [k]: Number(e.target.value) || 0 })}
                      className="h-7 text-xs font-mono"
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Padding</Label>
                  <Input
                    type="number"
                    value={resolved.padding ?? 0}
                    onChange={(e) => updateComponentProps(selected.id, { padding: Number(e.target.value) || 0 })}
                    className="h-7 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Gap</Label>
                  <Input
                    type="number"
                    value={resolved.gap ?? 8}
                    onChange={(e) => updateComponentProps(selected.id, { gap: Number(e.target.value) || 0 })}
                    className="h-7 text-xs font-mono"
                  />
                </div>
              </div>
              {isContainerType(selected.type) && (
                <div className="space-y-1.5">
                  <Label className="text-[11px]">Auto layout</Label>
                  <select
                    value={resolved.autoLayout ?? "none"}
                    onChange={(e) =>
                      updateComponentProps(selected.id, {
                        autoLayout: e.target.value as "none" | "horizontal" | "vertical",
                      })
                    }
                    className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                  >
                    <option value="none">Free / Absolute</option>
                    <option value="horizontal">Flex Row (Horizontal)</option>
                    <option value="vertical">Flex Column (Vertical)</option>
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-[11px]">Responsive sizing</Label>
                <select
                  value={resolved.responsive ?? "fixed"}
                  onChange={(e) =>
                    updateComponentProps(selected.id, {
                      responsive: e.target.value as "fixed" | "fill" | "hug",
                    })
                  }
                  className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                >
                  <option value="fixed">Fixed dimensions</option>
                  <option value="fill">Fill parent width</option>
                  <option value="hug">Hug content</option>
                </select>
              </div>
            </div>
          )}

          {inspectorTab === "Actions" && (
            <div className="space-y-3">
              {(["onClick", "onLongPress", "onChange"] as ActionEvent[]).map((ev) => {
                const actionObj = selected.actions[ev];
                const current = actionObj?.type ?? "none";
                return (
                  <div key={ev} className="rounded-lg border border-border bg-subtle p-2.5 space-y-2">
                    <Label className="text-[11px] font-mono">{ev}</Label>
                    <select
                      value={current}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "none") setComponentAction(selected.id, ev, { type: "none" });
                        if (val === "navigate")
                          setComponentAction(selected.id, ev, { type: "navigate", screenId: app.screens[0]?.id ?? "" });
                        if (val === "goBack") setComponentAction(selected.id, ev, { type: "goBack" });
                        if (val === "setVariable")
                          setComponentAction(selected.id, ev, {
                            type: "setVariable",
                            name: app.variables[0]?.name ?? "cartCount",
                            operation: "increment",
                            value: "1",
                          });
                        if (val === "workflow")
                          setComponentAction(selected.id, ev, { type: "workflow", workflowId: "wf_login" });
                        if (val === "toast")
                          setComponentAction(selected.id, ev, { type: "toast", message: "Added to bag!" });
                      }}
                      className="w-full h-7 rounded-md border border-border bg-background px-2 text-xs"
                    >
                      <option value="none">None</option>
                      <option value="navigate">Navigate to screen</option>
                      <option value="goBack">Go back</option>
                      <option value="setVariable">Update variable</option>
                      <option value="workflow">Trigger workflow</option>
                      <option value="toast">Show snackbar / toast</option>
                    </select>
                    {actionObj?.type === "navigate" && (
                      <select
                        value={actionObj.screenId}
                        onChange={(e) =>
                          setComponentAction(selected.id, ev, { type: "navigate", screenId: e.target.value })
                        }
                        className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                      >
                        {app.screens.map((s) => (
                          <option key={s.id} value={s.id}>
                            Target: {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {actionObj?.type === "setVariable" && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <Input
                          value={actionObj.name}
                          onChange={(e) =>
                            setComponentAction(selected.id, ev, { ...actionObj, name: e.target.value })
                          }
                          placeholder="cartCount"
                          className="h-7 text-xs font-mono"
                        />
                        <select
                          value={actionObj.operation}
                          onChange={(e) =>
                            setComponentAction(selected.id, ev, {
                              ...actionObj,
                              operation: e.target.value as "set" | "increment" | "decrement",
                            })
                          }
                          className="h-7 rounded border border-border bg-background px-1.5 text-xs"
                        >
                          <option value="increment">+1</option>
                          <option value="decrement">-1</option>
                          <option value="set">Set</option>
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {inspectorTab === "Data" && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11px]">Binding source</Label>
                <select
                  value={selected.binding?.kind ?? "static"}
                  onChange={(e) =>
                    setComponentBinding(selected.id, {
                      ...(selected.binding ?? {}),
                      kind: e.target.value as BindingKind,
                      value: selected.binding?.value ?? "",
                    })
                  }
                  className="w-full h-7 rounded-md border border-border bg-background px-2 text-xs"
                >
                  <option value="static">Static value</option>
                  <option value="variable">App variable</option>
                  <option value="database">Customer Database Query</option>
                  <option value="api">REST / GraphQL Response</option>
                  <option value="conditional">Conditional / Pipe Expression</option>
                </select>
              </div>
              {(selected.binding?.kind === "database" || selected.binding?.kind === "api") && (
                <div className="space-y-1.5">
                  <Label className="text-[11px]">Repeat / Query Source ID</Label>
                  <select
                    value={selected.binding?.repeatQueryId ?? selected.binding?.sourceId ?? ""}
                    onChange={(e) =>
                      setComponentBinding(selected.id, {
                        ...(selected.binding ?? { kind: "database", value: "" }),
                        sourceId: e.target.value || undefined,
                        repeatQueryId: selected.type === "list" || selected.type === "grid" ? e.target.value || undefined : selected.binding?.repeatQueryId,
                      })
                    }
                    className="w-full h-7 rounded-md border border-border bg-background px-2 text-xs font-mono"
                  >
                    <option value="">-- Select query / endpoint --</option>
                    {(app?.integrations?.queries ?? []).map((q) => (
                      <option key={q.id} value={q.id}>{q.name} ({q.table})</option>
                    ))}
                    {(app?.integrations?.restOperations ?? []).map((r) => (
                      <option key={r.id} value={r.id}>{r.method} {r.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-[11px]">Binding expression / template</Label>
                <Input
                  value={selected.binding?.value ?? ""}
                  onChange={(e) =>
                    setComponentBinding(selected.id, {
                      ...(selected.binding ?? {}),
                      kind: selected.binding?.kind ?? "variable",
                      value: e.target.value,
                    })
                  }
                  placeholder="e.g. {{currentItem.price | currency:USD}}"
                  className="h-7 text-xs font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">Pipe transformation (optional)</Label>
                <Input
                  value={selected.binding?.transform ?? ""}
                  onChange={(e) =>
                    setComponentBinding(selected.id, {
                      ...(selected.binding ?? { kind: "variable", value: "" }),
                      transform: e.target.value || undefined,
                    })
                  }
                  placeholder="currency:USD | uppercase | truncate:24"
                  className="h-7 text-xs font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">Empty / fallback value</Label>
                <Input
                  value={selected.binding?.fallback ?? ""}
                  onChange={(e) =>
                    setComponentBinding(selected.id, {
                      ...(selected.binding ?? { kind: "variable", value: "" }),
                      fallback: e.target.value || undefined,
                    })
                  }
                  placeholder="Loading..."
                  className="h-7 text-xs"
                />
              </div>
            </div>
          )}

          {inspectorTab === "Advanced" && (
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-subtle p-2.5 space-y-1 font-mono text-[11px]">
                <div>ID: {selected.id}</div>
                <div>Parent: {selected.parentId ?? "Root"}</div>
                <div>Android overrides: {Object.keys(selected.overrides.android ?? {}).length}</div>
                <div>iOS overrides: {Object.keys(selected.overrides.ios ?? {}).length}</div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="w-full text-xs"
                onClick={() => {
                  clearComponentOverrides(selected.id, "android");
                  clearComponentOverrides(selected.id, "ios");
                  toast.info("Cleared all platform overrides");
                }}
              >
                Clear all overrides
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="w-full text-xs"
                onClick={deleteSelected}
              >
                Delete component
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const CanvasStage = (
    <main
      onPointerDown={startCanvasPan}
      className={cn(
        "flex-1 min-w-0 min-h-0 relative dot-grid bg-background overflow-auto flex flex-col",
        panMode && "cursor-grab active:cursor-grabbing",
      )}
    >
      <div className="px-3 py-1.5 border-b border-border/70 bg-background/85 backdrop-blur flex items-center justify-between gap-2 shrink-0 sticky top-0 z-10">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex h-7 w-7 shrink-0"
            onClick={() => setLeftCollapsed(!leftCollapsed)}
            title="Toggle left panel"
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
            title="Pan canvas"
          >
            <Hand className="h-3.5 w-3.5" />
          </Button>
          <select
            value={devicePreset}
            onChange={(e) => setDevicePreset(e.target.value as "pixel-9" | "iphone-16" | "tablet")}
            className="h-7 rounded border border-border bg-surface px-2 text-[11px]"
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
          >
            Snap
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex h-7 w-7 shrink-0"
            onClick={() => setRightCollapsed(!rightCollapsed)}
            title="Toggle inspector"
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

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 rounded-full border border-border bg-surface/95 backdrop-blur px-3 py-1 flex items-center gap-2 shadow-lg">
        <button type="button" onClick={() => setZoom(zoom - 0.1)} aria-label="Zoom out" className="p-1 hover:text-primary">
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="text-[11px] font-mono w-10 text-center">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom(zoom + 0.1)} aria-label="Zoom in" className="p-1 hover:text-primary">
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(0.85);
            setPanOffset({ x: 0, y: 0 });
          }}
          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-hover"
        >
          Fit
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
                  <ResizablePanel defaultSize={20} minSize={14} maxSize={32} className="bg-surface">
                    {renderLeftPanelContent()}
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                </>
              )}

              <ResizablePanel defaultSize={58} minSize={30}>
                {CanvasStage}
              </ResizablePanel>

              {!rightCollapsed && (
                <>
                  <ResizableHandle withHandle />
                  <ResizablePanel defaultSize={22} minSize={16} maxSize={36} className="bg-surface">
                    {renderInspector()}
                  </ResizablePanel>
                </>
              )}
            </ResizablePanelGroup>
          </div>

          <div className="flex lg:hidden flex-1 min-w-0 min-h-0">
            {mobilePanel === "library" && <aside className="w-full bg-surface">{renderLeftPanelContent()}</aside>}
            {mobilePanel === "canvas" && CanvasStage}
            {mobilePanel === "inspector" && <aside className="w-full bg-surface">{renderInspector()}</aside>}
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
