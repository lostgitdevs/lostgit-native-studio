"use client";

import React, { memo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { ColorPickerField } from "@/components/studio/color-picker-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { isOverridden, resolveProps } from "@/features/editor/ops";
import { isContainerType } from "@/features/editor/tree";
import { cn } from "@/lib/utils";
import { useAIStore } from "@/stores/ai-store";
import { type InspectorTab } from "@/stores/editor-store";
import type {
  ActionEvent,
  AppComponent,
  AppSchema,
  BindingKind,
  ComponentAction,
  ComponentProps,
  DataBinding,
  EditScope,
  Platform,
  PropKey,
} from "@/types";

function Section({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/70 pb-2.5">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
      >
        <span>{title}</span>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
      {open && <div className="space-y-2.5 pt-1">{children}</div>}
    </div>
  );
}

function ScrubberInput({
  label,
  value,
  onChange,
  onBeginTransaction,
  onCommitTransaction,
  min = -9999,
  max = 9999,
  step = 1,
  overrideSlot,
}: {
  label: string;
  value: number | undefined;
  onChange: (n: number) => void;
  onBeginTransaction?: (label: string) => void;
  onCommitTransaction?: () => void;
  min?: number;
  max?: number;
  step?: number;
  overrideSlot?: React.ReactNode;
}) {
  const handleScrub = (e: React.PointerEvent) => {
    if (value === undefined) return;
    e.preventDefault();
    const startX = e.clientX;
    const orig = value;
    onBeginTransaction?.(`Adjust ${label}`);
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(min, Math.min(max, Math.round((orig + (ev.clientX - startX) * step) * 100) / 100));
      onChange(next);
    };
    const onUp = () => {
      onCommitTransaction?.();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center">
        <Label
          onPointerDown={handleScrub}
          title="Drag horizontally to scrub"
          className="text-[11px] cursor-ew-resize select-none hover:text-primary"
        >
          {label}
        </Label>
        {overrideSlot}
      </div>
      <Input
        type="number"
        value={value ?? ""}
        placeholder="Mixed"
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) onChange(Math.max(min, Math.min(max, parsed)));
        }}
        className="h-7 text-xs font-mono tabular-nums"
      />
    </div>
  );
}

export interface PropertiesInspectorProps {
  projectId: string;
  app: AppSchema;
  screenId: string;
  selectedComponents: AppComponent[];
  editScope: EditScope;
  inspectorTab: InspectorTab;
  setEditScope: (scope: EditScope) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  updateComponentProps: (id: string, patch: Partial<ComponentProps>, recordHistory?: boolean) => void;
  updateMultipleComponentProps: (updates: { id: string; patch: Partial<ComponentProps> }[], recordHistory?: boolean) => void;
  updateComponentMeta: (id: string, patch: Partial<Pick<AppComponent, "name" | "locked">>) => void;
  resetComponentOverride: (id: string, platform: Platform, key: PropKey) => void;
  clearComponentOverrides: (id: string, platform: Platform) => void;
  resetComponentStyles: (id: string) => void;
  copyComponentStyle: (id: string, from: Platform, to: Platform) => void;
  setComponentAction: (id: string, event: ActionEvent, action: ComponentAction) => void;
  setComponentBinding: (id: string, binding: DataBinding | null) => void;
  beginTransaction: (label: string) => void;
  commitTransaction: () => void;
  setAiDrawerOpen: (open: boolean) => void;
}

export const PropertiesInspector = memo(function PropertiesInspector({
  projectId,
  app,
  screenId,
  selectedComponents = [],
  editScope,
  inspectorTab,
  setEditScope,
  setInspectorTab,
  updateComponentProps,
  updateMultipleComponentProps,
  updateComponentMeta,
  resetComponentOverride,
  clearComponentOverrides,
  resetComponentStyles,
  copyComponentStyle,
  setComponentAction,
  setComponentBinding,
  beginTransaction,
  commitTransaction,
  setAiDrawerOpen,
}: PropertiesInspectorProps) {
  const [independentCorners, setIndependentCorners] = useState(false);

  if (selectedComponents.length === 0) {
    return (
      <div className="p-4 text-xs text-muted-foreground space-y-2.5">
        <div className="eyebrow">Properties</div>
        <p>Select any component on the Android or iOS canvas to inspect and customize shared or platform-specific properties.</p>
        <p className="text-[11px] font-mono opacity-80">
          Tips: Drag empty space to marquee-select · Shift+Click for multi-select · Double-click text to edit inline.
        </p>
      </div>
    );
  }

  const selected = selectedComponents[0]!;
  const isMulti = selectedComponents.length > 1;
  const activePlatform: Platform = editScope === "ios" ? "ios" : "android";
  const resolvedList = selectedComponents.map((c) =>
    editScope === "shared" ? c.props : resolveProps(c, activePlatform),
  );

  const getMixed = <K extends keyof ComponentProps>(key: K): ComponentProps[K] | undefined => {
    const first = resolvedList[0]?.[key];
    for (let i = 1; i < resolvedList.length; i++) {
      if (resolvedList[i]?.[key] !== first) return undefined;
    }
    return first;
  };

  const applyPropPatch = (patch: Partial<ComponentProps>, recordHistory = true) => {
    if (!isMulti) {
      updateComponentProps(selected.id, patch, recordHistory);
      return;
    }
    updateMultipleComponentProps(
      selectedComponents.map((c) => ({ id: c.id, patch })),
      recordHistory,
    );
  };

  const OverrideDot = ({ prop }: { prop: PropKey }) => {
    if (isMulti || editScope === "shared") return null;
    if (!isOverridden(selected, editScope, prop)) return null;
    return (
      <button
        type="button"
        onClick={() => resetComponentOverride(selected.id, editScope, prop)}
        title={`Reset ${editScope} override`}
        className="inline-flex items-center gap-1 text-[10px] font-mono text-primary hover:underline ml-auto"
      >
        <RotateCcw className="h-2.5 w-2.5" /> reset
      </button>
    );
  };

  const hasTextControl =
    !isMulti &&
    (selected.type === "text" ||
      selected.type === "heading" ||
      selected.type === "button" ||
      selected.type === "input" ||
      selected.type === "appbar" ||
      selected.type === "payment" ||
      selected.type === "switch" ||
      selected.type === "checkbox");

  return (
    <div className="flex flex-col h-full">
      <div className="p-2.5 border-b border-border bg-subtle space-y-2">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-semibold truncate">
            {isMulti ? `${selectedComponents.length} Selected` : selected.name}
          </span>
          <Badge variant="outline" className="text-[10px] font-mono">
            {isMulti ? "multi" : selected.type}
          </Badge>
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

        {!isMulti && (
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
        )}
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

      <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-3 text-xs">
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
                  setAiDrawerOpen(true);
                  void useAIStore.getState().sendPrompt({
                    prompt: qa.prompt,
                    projectId: projectId || "prj_atelier",
                    app,
                    activeScreenId: screenId,
                    selectedIds: selectedComponents.map((c) => c.id),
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
            {!isMulti && (
              <Section title="Component">
                <div className="space-y-1">
                  <Label className="text-[11px]">Name</Label>
                  <Input
                    value={selected.name}
                    onChange={(e) => updateComponentMeta(selected.id, { name: e.target.value })}
                    className="h-7 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                  <span className="truncate">{selected.id}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(selected.id);
                        toast.success("Component ID copied");
                      }}
                      className="p-1 hover:text-foreground"
                      title="Copy component ID"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateComponentMeta(selected.id, { locked: !selected.locked })}
                      className="p-1 hover:text-foreground"
                      title={selected.locked ? "Unlock" : "Lock"}
                    >
                      {selected.locked ? <Lock className="h-3 w-3 text-warning" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPropPatch({ hidden: !getMixed("hidden") })}
                      className="p-1 hover:text-foreground"
                      title={getMixed("hidden") ? "Show" : "Hide"}
                    >
                      {getMixed("hidden") ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    </button>
                  </div>
                </div>
                {hasTextControl && (
                  <div className="space-y-1">
                    <div className="flex items-center">
                      <Label className="text-[11px]">Text</Label>
                      <OverrideDot prop="text" />
                    </div>
                    <Input
                      value={getMixed("text") ?? ""}
                      onChange={(e) => applyPropPatch({ text: e.target.value })}
                      className="h-7 text-xs"
                    />
                  </div>
                )}
              </Section>
            )}

            <Section title="Appearance">
              <ColorPickerField
                label="Background"
                value={getMixed("background")}
                fallbackColor={app.theme.primary}
                projectSwatches={[app.theme.primary, "#6750A4", "#007AFF", "#16A34A", "#F4F4F5", "#141419", "#09090B", "#FFFFFF"]}
                onChangeLive={(v) => applyPropPatch({ background: v })}
                onBeginTransaction={beginTransaction}
                onCommitTransaction={commitTransaction}
                overrideSlot={<OverrideDot prop="background" />}
              />

              <ColorPickerField
                label="Text color"
                value={getMixed("color")}
                fallbackColor="#F4F4F5"
                projectSwatches={["#FFFFFF", "#F4F4F5", "#A1A1AA", "#09090B", app.theme.primary, "#34D399", "#FB7185", "#60A5FA"]}
                onChangeLive={(v) => applyPropPatch({ color: v })}
                onBeginTransaction={beginTransaction}
                onCommitTransaction={commitTransaction}
                overrideSlot={<OverrideDot prop="color" />}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Opacity ({getMixed("opacity") ?? 100}%)</Label>
                  <OverrideDot prop="opacity" />
                </div>
                <Slider
                  value={[getMixed("opacity") ?? 100]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={([val]) => applyPropPatch({ opacity: val ?? 100 })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <ScrubberInput
                  label="Radius"
                  min={0}
                  max={999}
                  value={getMixed("radius") ?? 12}
                  onChange={(v) => applyPropPatch({ radius: v })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                  overrideSlot={<OverrideDot prop="radius" />}
                />
                <ScrubberInput
                  label="Border px"
                  min={0}
                  max={24}
                  value={getMixed("borderWidth") ?? 0}
                  onChange={(v) => applyPropPatch({ borderWidth: v })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                  overrideSlot={<OverrideDot prop="borderWidth" />}
                />
              </div>

              <button
                type="button"
                onClick={() => setIndependentCorners(!independentCorners)}
                className="text-[10px] font-mono text-primary hover:underline"
              >
                {independentCorners ? "Hide individual corners" : "+ Independent corner radii"}
              </button>

              {independentCorners && (
                <div className="grid grid-cols-4 gap-1">
                  {(["cornerTopLeft", "cornerTopRight", "cornerBottomLeft", "cornerBottomRight"] as const).map((ck) => (
                    <Input
                      key={ck}
                      type="number"
                      min={0}
                      value={getMixed(ck) ?? getMixed("radius") ?? 12}
                      onChange={(e) => applyPropPatch({ [ck]: Math.max(0, Number(e.target.value) || 0) })}
                      className="h-6 text-[10px] font-mono px-1"
                      title={ck}
                    />
                  ))}
                </div>
              )}

              {(getMixed("borderWidth") ?? 0) > 0 && (
                <ColorPickerField
                  label="Border color"
                  value={getMixed("borderColor")}
                  fallbackColor="#383842"
                  onChangeLive={(v) => applyPropPatch({ borderColor: v })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                />
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Shadow</Label>
                  <select
                    value={getMixed("shadow") ?? "none"}
                    onChange={(e) => applyPropPatch({ shadow: e.target.value as "none" | "sm" | "md" | "lg" })}
                    className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                  >
                    <option value="none">None</option>
                    <option value="sm">Small</option>
                    <option value="md">Medium</option>
                    <option value="lg">Large</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Gradient</Label>
                  <Input
                    value={getMixed("gradient") ?? ""}
                    onChange={(e) => applyPropPatch({ gradient: e.target.value || undefined })}
                    placeholder="linear-gradient(...)"
                    className="h-7 text-[11px] font-mono"
                  />
                </div>
              </div>
            </Section>

            <Section title="Typography" defaultOpen={hasTextControl}>
              <div className="grid grid-cols-2 gap-2">
                <ScrubberInput
                  label="Font size"
                  min={8}
                  max={96}
                  value={getMixed("fontSize") ?? 14}
                  onChange={(v) => applyPropPatch({ fontSize: v })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                  overrideSlot={<OverrideDot prop="fontSize" />}
                />
                <div className="space-y-1">
                  <Label className="text-[11px]">Weight</Label>
                  <select
                    value={getMixed("fontWeight") ?? 500}
                    onChange={(e) => applyPropPatch({ fontWeight: Number(e.target.value) })}
                    className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                  >
                    <option value={400}>400 Regular</option>
                    <option value={500}>500 Medium</option>
                    <option value={600}>600 Semibold</option>
                    <option value={700}>700 Bold</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(["left", "center", "right"] as const).map((al) => (
                  <Button
                    key={al}
                    type="button"
                    size="sm"
                    variant={getMixed("align") === al ? "default" : "outline"}
                    className="h-6 text-[10px] capitalize"
                    onClick={() => applyPropPatch({ align: al })}
                  >
                    {al}
                  </Button>
                ))}
              </div>
            </Section>
          </>
        )}

        {inspectorTab === "Layout" && (
          <>
            <Section title="Position & Dimensions">
              <div className="grid grid-cols-2 gap-2">
                <ScrubberInput
                  label="X"
                  value={getMixed("x")}
                  onChange={(v) => applyPropPatch({ x: v })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                />
                <ScrubberInput
                  label="Y"
                  value={getMixed("y")}
                  onChange={(v) => applyPropPatch({ y: v })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                />
                <ScrubberInput
                  label="Width"
                  min={16}
                  max={1200}
                  value={getMixed("w")}
                  onChange={(v) => applyPropPatch({ w: v, responsive: "fixed" })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                />
                <ScrubberInput
                  label="Height"
                  min={12}
                  max={2000}
                  value={getMixed("h")}
                  onChange={(v) => applyPropPatch({ h: v, responsive: "fixed" })}
                  onBeginTransaction={beginTransaction}
                  onCommitTransaction={commitTransaction}
                />
                <ScrubberInput
                  label="Min W"
                  min={0}
                  value={getMixed("minW") ?? 20}
                  onChange={(v) => applyPropPatch({ minW: v })}
                />
                <ScrubberInput
                  label="Max W"
                  min={20}
                  value={getMixed("maxW") ?? 540}
                  onChange={(v) => applyPropPatch({ maxW: v })}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <Label className="text-[11px]">Aspect ratio lock</Label>
                <Switch
                  checked={getMixed("aspectRatioLocked") === true}
                  onCheckedChange={(v) => applyPropPatch({ aspectRatioLocked: v })}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px]">Sizing mode</Label>
                <select
                  value={getMixed("responsive") ?? "fixed"}
                  onChange={(e) => applyPropPatch({ responsive: e.target.value as "fixed" | "fill" | "hug" })}
                  className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                >
                  <option value="fixed">Fixed dimensions</option>
                  <option value="fill">Fill parent width</option>
                  <option value="hug">Hug contents</option>
                </select>
              </div>
            </Section>

            <Section title="Spacing & Auto Layout">
              <div className="grid grid-cols-3 gap-1.5">
                <ScrubberInput label="Padding" min={0} max={96} value={getMixed("padding") ?? 10} onChange={(v) => applyPropPatch({ padding: v })} />
                <ScrubberInput label="Margin" min={0} max={96} value={getMixed("margin") ?? 0} onChange={(v) => applyPropPatch({ margin: v })} />
                <ScrubberInput label="Gap" min={0} max={96} value={getMixed("gap") ?? 12} onChange={(v) => applyPropPatch({ gap: v })} />
              </div>

              {!isMulti && isContainerType(selected.type) && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-[11px]">Layout mode</Label>
                    <select
                      value={getMixed("autoLayout") ?? "none"}
                      onChange={(e) =>
                        applyPropPatch({
                          autoLayout: e.target.value as "none" | "horizontal" | "vertical" | "grid",
                        })
                      }
                      className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                    >
                      <option value="none">Freeform / Absolute</option>
                      <option value="vertical">Auto Layout · Column</option>
                      <option value="horizontal">Auto Layout · Row</option>
                      <option value="grid">Auto Layout · Grid</option>
                    </select>
                  </div>

                  {getMixed("autoLayout") === "grid" && (
                    <ScrubberInput
                      label="Grid columns"
                      min={1}
                      max={6}
                      value={getMixed("columns") ?? 2}
                      onChange={(v) => applyPropPatch({ columns: v })}
                    />
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Align items</Label>
                      <select
                        value={getMixed("alignItems") ?? "start"}
                        onChange={(e) => applyPropPatch({ alignItems: e.target.value as "start" | "center" | "end" | "stretch" })}
                        className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                      >
                        <option value="start">Start</option>
                        <option value="center">Center</option>
                        <option value="end">End</option>
                        <option value="stretch">Stretch</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Justify</Label>
                      <select
                        value={getMixed("justifyContent") ?? "start"}
                        onChange={(e) => applyPropPatch({ justifyContent: e.target.value as "start" | "center" | "end" | "between" })}
                        className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
                      >
                        <option value="start">Start</option>
                        <option value="center">Center</option>
                        <option value="end">End</option>
                        <option value="between">Space between</option>
                      </select>
                    </div>
                  </div>
                </>
              )}
            </Section>
          </>
        )}

        {inspectorTab === "Actions" && !isMulti && (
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
                        setComponentAction(selected.id, ev, { type: "toast", message: "Action triggered" });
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
                        placeholder="Variable"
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
                        <option value="set">set</option>
                        <option value="increment">+1</option>
                        <option value="decrement">-1</option>
                      </select>
                    </div>
                  )}
                  {actionObj?.type === "toast" && (
                    <Input
                      value={actionObj.message}
                      onChange={(e) =>
                        setComponentAction(selected.id, ev, { type: "toast", message: e.target.value })
                      }
                      placeholder="Message"
                      className="h-7 text-xs"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {inspectorTab === "Data" && !isMulti && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-[11px]">Binding source</Label>
              <select
                value={selected.binding?.kind ?? "static"}
                onChange={(e) => {
                  const k = e.target.value as BindingKind;
                  setComponentBinding(selected.id, k === "static" ? null : { kind: k, value: selected.binding?.value ?? "{{cartCount}}" });
                }}
                className="w-full h-7 rounded border border-border bg-background px-2 text-xs"
              >
                <option value="static">Static value</option>
                <option value="variable">App state variable</option>
                <option value="database">Database table field</option>
                <option value="api">REST / GraphQL response</option>
              </select>
            </div>
            {selected.binding && (
              <div className="space-y-1">
                <Label className="text-[11px]">Expression / Path</Label>
                <Input
                  value={selected.binding.value}
                  onChange={(e) => setComponentBinding(selected.id, { ...selected.binding!, value: e.target.value })}
                  className="h-7 text-xs font-mono"
                />
              </div>
            )}
          </div>
        )}

        {inspectorTab === "Advanced" && !isMulti && (
          <div className="space-y-3">
            <Button
              size="sm"
              variant="outline"
              className="w-full h-7 text-xs"
              onClick={() => {
                resetComponentStyles(selected.id);
                toast.success("Reset component styles and overrides");
              }}
            >
              Reset styles to default
            </Button>
            {editScope !== "shared" && (
              <Button
                size="sm"
                variant="outline"
                className="w-full h-7 text-xs text-destructive"
                onClick={() => {
                  clearComponentOverrides(selected.id, editScope);
                  toast.success(`Cleared ${editScope} overrides`);
                }}
              >
                Clear {editScope} overrides
              </Button>
            )}
            <pre className="rounded-lg border border-border bg-subtle p-2.5 text-[10px] font-mono overflow-x-auto max-h-64">
              {JSON.stringify({ id: selected.id, type: selected.type, props: selected.props, overrides: selected.overrides }, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
});
