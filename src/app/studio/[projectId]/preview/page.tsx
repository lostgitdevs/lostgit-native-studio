"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Battery,
  Camera,
  Keyboard,
  MapPin,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  Smartphone,
  Tablet,
  TabletSmartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { MobileComponentRenderer } from "@/components/common/app-renderer";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { resolveProps } from "@/features/editor/ops";
import { buildComponentTree, isContainerType, type TreeNode } from "@/features/editor/tree";
import {
  createRuntimeState,
  executeComponentAction,
  type PrototypeRuntimeState,
} from "@/features/prototype/runtime";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/stores/editor-store";
import type { AppComponent, Platform } from "@/types";

export default function StudioPreviewPage() {
  const { app } = useEditorStore();
  const [device, setDevice] = useState<"android" | "ios" | "tablet" | "both">("both");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [darkApp, setDarkApp] = useState(app?.theme.mode === "dark");
  const [safeArea, setSafeArea] = useState(true);
  const [online, setOnline] = useState(true);
  const [battery, setBattery] = useState(84);
  const [gpsEnabled, setGpsEnabled] = useState(true);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [permissionPrompt, setPermissionPrompt] = useState<"Camera" | "Location" | null>(null);
  const [runtime, setRuntime] = useState<PrototypeRuntimeState | null>(() =>
    app ? createRuntimeState(app) : null,
  );

  useEffect(() => {
    if (app && !runtime) {
      setRuntime(createRuntimeState(app));
    }
  }, [app, runtime]);

  if (!app || !runtime) return null;

  const activeScreen = app.screens.find((s) => s.id === runtime.currentScreenId) ?? app.screens[0];
  const tree = activeScreen ? buildComponentTree(activeScreen.components) : [];

  const handleAction = (cmp: AppComponent) => {
    const click = cmp.actions.onClick;
    if (!click || click.type === "none") return;
    setRuntime((prev) =>
      prev ? executeComponentAction(prev, click, (msg) => toast.info(msg)) : prev,
    );
  };

  const renderRuntimeNode = (node: TreeNode, platform: Platform, inFlow: boolean): React.ReactNode => {
    const cmp = node.component;
    const rp = resolveProps(cmp, platform);
    if (rp.hidden) return null;

    const parentAuto =
      isContainerType(cmp.type) &&
      (rp.autoLayout === "horizontal" || rp.autoLayout === "vertical" || cmp.type === "grid");

    const childrenContent = node.children.map((c) => renderRuntimeNode(c, platform, parentAuto));

    const stylePos: React.CSSProperties = inFlow
      ? { position: "relative", width: rp.responsive === "fill" ? "100%" : rp.w, height: rp.h, flexShrink: 0 }
      : { position: "absolute", left: rp.x, top: rp.y, width: rp.w, height: rp.h };

    return (
      <div key={cmp.id} style={stylePos}>
        <MobileComponentRenderer
          component={cmp}
          platform={platform}
          primaryColor={app.theme.primary}
          interactive
          variables={runtime.variables}
          childrenContent={childrenContent}
          onAction={handleAction}
        />
      </div>
    );
  };

  const renderPhone = (platform: Platform, width = 360, height = 720) => {
    const w = orientation === "landscape" ? height : width;
    const h = orientation === "landscape" ? width : height;
    return (
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
          {platform === "android" ? <Smartphone className="h-3.5 w-3.5 text-android" /> : <TabletSmartphone className="h-3.5 w-3.5 text-ios" />}
          <span>{platform === "android" ? "Android Prototype" : "iOS Prototype"}</span>
        </div>

        <div
          style={{ width: w, height: h }}
          className={cn(
            "relative border-2 border-border shadow-2xl overflow-hidden",
            platform === "ios" ? "rounded-[34px]" : "rounded-[22px]",
            darkApp ? "app-dark bg-[var(--app-bg)]" : "app-light bg-[var(--app-bg)]",
          )}
        >
          <div className="absolute inset-x-0 top-0 h-6 px-4 flex items-center justify-between text-[10px] font-mono z-20 pointer-events-none text-[var(--app-muted)]">
            <span>9:41</span>
            <div className="flex items-center gap-1.5">
              {gpsEnabled && <MapPin className="h-2.5 w-2.5" />}
              {online ? <Wifi className="h-2.5 w-2.5" /> : <WifiOff className="h-2.5 w-2.5 text-destructive" />}
              <span>{battery}%</span>
            </div>
          </div>

          {safeArea && (
            <div className="absolute inset-x-3 top-6 bottom-4 border border-dashed border-primary/25 pointer-events-none z-20 rounded-xl" />
          )}

          {tree.map((node) => renderRuntimeNode(node, platform, false))}

          {permissionPrompt && (
            <div className="absolute inset-0 bg-black/50 z-40 flex items-center justify-center p-6">
              <div className="w-full rounded-2xl bg-card text-foreground border border-border p-4 space-y-3 text-center shadow-xl">
                <div className="text-sm font-semibold">Allow {app.name} to access {permissionPrompt}?</div>
                <p className="text-xs text-muted-foreground">
                  Simulated {platform === "ios" ? "iOS system" : "Android Material"} permission dialog.
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => setPermissionPrompt(null)}>
                    Deny
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => {
                      toast.success(`${permissionPrompt} permission allowed (demo)`);
                      setPermissionPrompt(null);
                    }}
                  >
                    Allow
                  </Button>
                </div>
              </div>
            </div>
          )}

          {keyboardOpen && (
            <div className="absolute inset-x-0 bottom-0 h-44 bg-zinc-900/95 border-t border-zinc-700 p-3 z-30 flex flex-col justify-between text-[11px] font-mono text-zinc-400">
              <span>Simulated soft keyboard</span>
              <Button size="sm" variant="secondary" className="h-7 text-xs w-fit ml-auto" onClick={() => setKeyboardOpen(false)}>
                Dismiss
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-background overflow-hidden">
      {!fullscreen && (
        <aside className="w-full lg:w-76 border-b lg:border-b-0 lg:border-r border-border bg-surface p-4 space-y-5 overflow-y-auto thin-scroll">
          <div className="flex items-center justify-between">
            <div className="eyebrow">Prototype Runtime</div>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-[10px] px-2 gap-1"
                disabled={runtime.history.length === 0}
                onClick={() => setRuntime((r) => (r ? executeComponentAction(r, { type: "goBack" }) : r))}
              >
                <ArrowLeft className="h-3 w-3" /> Back
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 text-[10px] px-2 gap-1"
                onClick={() => {
                  setRuntime(createRuntimeState(app));
                  toast.info("Runtime state reset");
                }}
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium">Screens</div>
            <div className="flex flex-wrap gap-1.5">
              {app.screens.map((s) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant={s.id === activeScreen?.id ? "default" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => setRuntime((r) => (r ? executeComponentAction(r, { type: "navigate", screenId: s.id }) : r))}
                >
                  {s.name}
                </Button>
              ))}
            </div>
          </div>

          {/* Live Runtime Variables */}
          <div className="space-y-1.5 pt-2 border-t border-border">
            <div className="eyebrow">Runtime Variables</div>
            {Object.keys(runtime.variables).length === 0 ? (
              <div className="text-[11px] text-muted-foreground">No variables defined.</div>
            ) : (
              <div className="space-y-1">
                {Object.entries(runtime.variables).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between text-xs font-mono bg-background border border-border rounded px-2 py-1">
                    <span>{k}</span>
                    <span className="text-primary">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <div className="text-xs font-medium">Target Frame</div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "both" as const, label: "Side-by-side" },
                { id: "android" as const, label: "Android" },
                { id: "ios" as const, label: "iOS" },
                { id: "tablet" as const, label: "Tablet" },
              ].map((d) => (
                <Button
                  key={d.id}
                  size="sm"
                  variant={device === d.id ? "secondary" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => setDevice(d.id)}
                >
                  {d.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-3 text-xs pt-2 border-t border-border">
            <label className="flex items-center justify-between">
              <span>Dark app theme</span>
              <Switch checked={darkApp} onCheckedChange={setDarkApp} />
            </label>
            <label className="flex items-center justify-between">
              <span>Safe area guides</span>
              <Switch checked={safeArea} onCheckedChange={setSafeArea} />
            </label>
            <label className="flex items-center justify-between">
              <span>Network online</span>
              <Switch checked={online} onCheckedChange={setOnline} />
            </label>
            <label className="flex items-center justify-between">
              <span>GPS location</span>
              <Switch checked={gpsEnabled} onCheckedChange={setGpsEnabled} />
            </label>
            <label className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Keyboard className="h-3.5 w-3.5" /> Keyboard</span>
              <Switch checked={keyboardOpen} onCheckedChange={setKeyboardOpen} />
            </label>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Battery className="h-3.5 w-3.5" /> Battery ({battery}%)</span>
              <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => setBattery(battery === 84 ? 18 : 84)}>
                Toggle low
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><ShieldAlert className="h-3.5 w-3.5" /> Permissions</span>
              <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => setPermissionPrompt("Camera")}>
                Test dialog
              </Button>
            </div>
          </div>

          {runtime.eventLog.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-border">
              <div className="eyebrow">Action Log</div>
              <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[10px] text-muted-foreground">
                {runtime.eventLog.map((ev) => (
                  <div key={ev.id}>[{ev.at}] {ev.text}</div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border">
            <Button size="sm" variant="outline" className="h-7 text-xs flex-1" onClick={() => setOrientation(orientation === "portrait" ? "landscape" : "portrait")}>
              {orientation}
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toast.success("Refreshed preview")} title="Refresh">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setFullscreen(true)} title="Fullscreen">
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toast.success("Captured screen snapshot (demo)")} title="Capture">
              <Camera className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toast.success("Copied preview link")} title="Share">
              <Share2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </aside>
      )}

      <main className="flex-1 overflow-auto dot-grid p-8 flex items-start justify-center gap-10 relative">
        {fullscreen && (
          <Button
            size="sm"
            variant="secondary"
            className="fixed bottom-4 right-4 z-30 gap-1.5"
            onClick={() => setFullscreen(false)}
          >
            <Minimize2 className="h-3.5 w-3.5" /> Exit fullscreen
          </Button>
        )}
        {device === "both" && (
          <>
            {renderPhone("android")}
            {renderPhone("ios")}
          </>
        )}
        {device === "android" && renderPhone("android")}
        {device === "ios" && renderPhone("ios")}
        {device === "tablet" && (
          <div className="flex flex-col items-center gap-2">
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
              <Tablet className="h-3.5 w-3.5" /> Tablet Browser Sim
            </div>
            {renderPhone("android", 540, 720)}
          </div>
        )}
      </main>
    </div>
  );
}
