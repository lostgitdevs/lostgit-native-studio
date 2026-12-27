"use client";

import { OrbitControls } from "@react-three/drei";
import { type ComponentRef, useEffect, useRef } from "react";
import { RotateCcw } from "lucide-react";
import { ExperienceCanvas } from "@/components/three/core/ExperienceCanvas";
import { AndroidDevice } from "@/components/three/devices/AndroidDevice";
import { IOSDevice } from "@/components/three/devices/IOSDevice";
import { ConnectionLines } from "@/components/three/effects/ConnectionLines";
import { HolographicGrid } from "@/components/three/effects/HolographicGrid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { ECOMMERCE_SCREENS, useExperienceStore } from "@/stores/experienceStore";

const accentSwatches = ["#8B5CF6", "#2563EB", "#059669", "#EA580C", "#E11D48"];

function PlaygroundRig({
  controlsRef,
}: {
  controlsRef: React.RefObject<ComponentRef<typeof OrbitControls> | null>;
}) {
  const cameraAngle = useExperienceStore((s) => s.cameraAngle);
  const cameraResetNonce = useExperienceStore((s) => s.cameraResetNonce);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (cameraAngle === "front") {
      ctrl.object.position.set(0, 0.1, 4.1);
    } else if (cameraAngle === "rear") {
      ctrl.object.position.set(0, 0.15, -4.1);
    } else {
      ctrl.object.position.set(3.4, 0.25, 2.3);
    }
    ctrl.target.set(0, 0, 0);
    ctrl.update();
  }, [cameraAngle, cameraResetNonce, controlsRef]);

  return null;
}

export default function PlaygroundSection() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const {
    activeScreenIndex,
    appThemeMode,
    sharedAccent,
    androidAccentOverride,
    iosAccentOverride,
    playgroundTarget,
    cameraAngle,
    explodedAmount,
    showHint,
    setActiveScreenIndex,
    setAppThemeMode,
    setSharedAccent,
    setAndroidAccentOverride,
    setIosAccentOverride,
    setPlaygroundTarget,
    setCameraAngle,
    setExplodedAmount,
    triggerCameraReset,
    dismissHint,
    resetPlayground,
  } = useExperienceStore();

  return (
    <section data-section="playground" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="eyebrow mb-2">Interactive 3D Device Playground</div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Experience both platforms.
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Drag to rotate devices, inspect rear camera housings, switch between 10 application screens, or explode UI layers.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={resetPlayground} className="gap-1.5 self-start">
          <RotateCcw className="h-3.5 w-3.5" /> Reset playground
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 space-y-5 text-xs">
          <div className="space-y-2">
            <div className="eyebrow">Devices</div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-background p-1 border border-border">
              {(["both", "android", "ios"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPlaygroundTarget(t)}
                  className={cn(
                    "py-1.5 rounded text-xs font-medium capitalize",
                    playgroundTarget === t ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {t === "ios" ? "iOS" : t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="eyebrow">Camera Angle</div>
            <div className="grid grid-cols-4 gap-1">
              {(["front", "rear", "side"] as const).map((ang) => (
                <Button
                  key={ang}
                  size="sm"
                  variant={cameraAngle === ang ? "secondary" : "outline"}
                  className="h-7 text-[11px] capitalize"
                  onClick={() => setCameraAngle(ang)}
                >
                  {ang}
                </Button>
              ))}
              <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={triggerCameraReset}>
                Reset
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="eyebrow">Application Screen ({activeScreenIndex + 1}/10)</div>
            <select
              value={activeScreenIndex}
              onChange={(e) => setActiveScreenIndex(Number(e.target.value))}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
              aria-label="Select 3D app screen"
            >
              {ECOMMERCE_SCREENS.map((name, i) => (
                <option key={name} value={i}>
                  {i + 1}. {name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="eyebrow">App Theme</span>
              <div className="flex gap-1">
                {(["dark", "light"] as const).map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={appThemeMode === m ? "default" : "outline"}
                    className="h-6 text-[11px] capitalize px-2.5"
                    onClick={() => setAppThemeMode(m)}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="eyebrow">Shared Accent (Both Platforms)</div>
            <div className="flex gap-2">
              {accentSwatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setSharedAccent(hex);
                    setAndroidAccentOverride(null);
                    setIosAccentOverride(null);
                  }}
                  className={cn(
                    "h-6 w-6 rounded-full border",
                    sharedAccent === hex && !androidAccentOverride && !iosAccentOverride ? "ring-2 ring-foreground" : "border-transparent",
                  )}
                  style={{ backgroundColor: hex }}
                  aria-label={`Shared color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
            <Button
              size="sm"
              variant={androidAccentOverride ? "default" : "outline"}
              className="h-7 text-[11px]"
              onClick={() => setAndroidAccentOverride(androidAccentOverride ? null : "#059669")}
            >
              {androidAccentOverride ? "Android: Emerald" : "Override Android"}
            </Button>
            <Button
              size="sm"
              variant={iosAccentOverride ? "default" : "outline"}
              className="h-7 text-[11px]"
              onClick={() => setIosAccentOverride(iosAccentOverride ? null : "#E11D48")}
            >
              {iosAccentOverride ? "iOS: Crimson" : "Override iOS"}
            </Button>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Exploded Assembly</span>
              <span className="font-mono text-[11px]">{Math.round(explodedAmount * 100)}%</span>
            </div>
            <Slider
              value={[Math.round(explodedAmount * 100)]}
              min={0}
              max={100}
              step={5}
              onValueChange={([val]) => setExplodedAmount((val ?? 0) / 100)}
            />
          </div>
        </div>

        {/* 3D Interactive Canvas */}
        <div className="lg:col-span-8 relative" onPointerDown={() => showHint && dismissHint()}>
          <ExperienceCanvas
            heightClass="h-[460px] sm:h-[540px]"
            cameraPos={[0, 0.1, 4.1]}
            fov={38}
            fallbackLabel="Interactive Playground 2D Fallback"
          >
            {({ preset, dark, reducedMotion, visible }) => (
              <>
                <PlaygroundRig controlsRef={controlsRef} />
                <OrbitControls
                  ref={controlsRef}
                  enableZoom={false}
                  enablePan={false}
                  enableDamping={!reducedMotion}
                  dampingFactor={0.07}
                  minPolarAngle={Math.PI * 0.28}
                  maxPolarAngle={Math.PI * 0.72}
                />
                <HolographicGrid dark={dark} shadersEnabled={preset.shadersEnabled} animated={!reducedMotion && visible} />
                <ConnectionLines visible={playgroundTarget === "both"} shadersEnabled={preset.shadersEnabled} />

                {(playgroundTarget === "both" || playgroundTarget === "android") && (
                  <group position={[playgroundTarget === "both" ? -0.72 : 0, 0, 0]}>
                    <AndroidDevice preset={preset} exploded={explodedAmount} interactiveScreen />
                  </group>
                )}
                {(playgroundTarget === "both" || playgroundTarget === "ios") && (
                  <group position={[playgroundTarget === "both" ? 0.72 : 0, 0, 0]}>
                    <IOSDevice preset={preset} exploded={explodedAmount} interactiveScreen />
                  </group>
                )}
              </>
            )}
          </ExperienceCanvas>

          {showHint && (
            <Badge
              variant="secondary"
              className="pointer-events-none absolute top-3 left-3 text-[10px] font-mono opacity-90"
            >
              Drag to orbit · Scroll passes through · Click screen to advance
            </Badge>
          )}
        </div>
      </div>
    </section>
  );
}
