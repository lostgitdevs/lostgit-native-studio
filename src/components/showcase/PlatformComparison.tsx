"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { DeviceFrame } from "./DeviceFrame";
import { DeviceScreen } from "./DeviceScreen";

export function PlatformComparison() {
  const [view, setView] = useState<"both" | "android" | "ios">("both");
  const [editScope, setEditScope] = useState<"shared" | "android" | "ios">("shared");
  const [appMode, setAppMode] = useState<"dark" | "light">("dark");

  const [sharedTitle, setSharedTitle] = useState("Instant checkout");
  const [sharedCta, setSharedCta] = useState("Continue");
  const [androidAccent, setAndroidAccent] = useState("#6750A4");
  const [iosAccent, setIosAccent] = useState("#007AFF");
  const [androidFab, setAndroidFab] = useState(true);
  const [iosApplePay, setIosApplePay] = useState(true);

  const resetDemo = () => {
    setView("both");
    setEditScope("shared");
    setAppMode("dark");
    setSharedTitle("Instant checkout");
    setSharedCta("Continue");
    setAndroidAccent("#6750A4");
    setIosAccent("#007AFF");
    setAndroidFab(true);
    setIosApplePay(true);
  };

  return (
    <section data-section="platforms" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div className="max-w-xl">
          <div className="eyebrow mb-2">Platform comparison</div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            One project. Native experiences.
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Edit shared properties for both targets or switch to Android/iOS overrides without losing state.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-elevated p-1">
            {(["both", "android", "ios"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors",
                  view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v === "both" ? "Both" : v === "ios" ? "iOS" : "Android"}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            className="text-xs"
            onClick={() => setAppMode(appMode === "dark" ? "light" : "dark")}
          >
            {appMode === "dark" ? "Dark app" : "Light app"}
          </Button>
          <Button size="sm" variant="ghost" className="text-xs gap-1" onClick={resetDemo}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live controls */}
        <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Property Scope</span>
            <Badge variant="outline" className="text-[10px] font-mono capitalize">{editScope}</Badge>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-background p-1 border border-border">
            {(["shared", "android", "ios"] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setEditScope(sc)}
                className={cn(
                  "py-1 rounded text-xs font-medium capitalize transition-colors",
                  editScope === sc ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {sc === "ios" ? "iOS" : sc}
              </button>
            ))}
          </div>

          {editScope === "shared" && (
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-muted-foreground">Shared screen headline</label>
                <Input value={sharedTitle} onChange={(e) => setSharedTitle(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-muted-foreground">Shared button label</label>
                <Input value={sharedCta} onChange={(e) => setSharedCta(e.target.value)} className="h-8 text-xs" />
              </div>
            </div>
          )}

          {editScope === "android" && (
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-android font-mono">Material 3 accent</label>
                <div className="flex gap-2">
                  {["#6750A4", "#059669", "#EA580C"].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAndroidAccent(hex)}
                      className={cn("h-6 w-6 rounded-full border", androidAccent === hex && "ring-2 ring-foreground")}
                      style={{ backgroundColor: hex }}
                      aria-label={`Android color ${hex}`}
                    />
                  ))}
                </div>
              </div>
              <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => setAndroidFab(!androidFab)}>
                Floating Action Button: {androidFab ? "Shown" : "Hidden"}
              </Button>
            </div>
          )}

          {editScope === "ios" && (
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-ios font-mono">SwiftUI tint</label>
                <div className="flex gap-2">
                  {["#007AFF", "#8B5CF6", "#E11D48"].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setIosAccent(hex)}
                      className={cn("h-6 w-6 rounded-full border", iosAccent === hex && "ring-2 ring-foreground")}
                      style={{ backgroundColor: hex }}
                      aria-label={`iOS color ${hex}`}
                    />
                  ))}
                </div>
              </div>
              <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => setIosApplePay(!iosApplePay)}>
                Apple Pay sheet: {iosApplePay ? "Enabled" : "Disabled"}
              </Button>
            </div>
          )}
        </div>

        {/* Device Previews */}
        <div className="lg:col-span-8 flex flex-wrap items-start justify-center gap-6">
          {(view === "both" || view === "android") && (
            <DeviceFrame platform="android" mode={appMode} className="w-[272px]">
              <DeviceScreen
                platform="android"
                mode={appMode}
                title={sharedTitle}
                subtitle="Google Pay · Material DatePicker"
                primaryColor={androidAccent}
                ctaLabel={sharedCta}
              >
                <div className="flex items-center justify-between text-[11px] px-1">
                  <span>Google Sign-In</span>
                  <span className="font-mono opacity-70">{androidFab ? "FAB +" : "No FAB"}</span>
                </div>
              </DeviceScreen>
            </DeviceFrame>
          )}

          {(view === "both" || view === "ios") && (
            <DeviceFrame platform="ios" mode={appMode} className="w-[272px]">
              <DeviceScreen
                platform="ios"
                mode={appMode}
                title={sharedTitle}
                subtitle={iosApplePay ? "Apple Pay · Native DatePicker" : "Card · Native DatePicker"}
                primaryColor={iosAccent}
                ctaLabel={sharedCta}
              >
                <div className="flex items-center justify-between text-[11px] px-1">
                  <span>Sign in with Apple</span>
                  <span className="font-mono opacity-70">Swipe back</span>
                </div>
              </DeviceScreen>
            </DeviceFrame>
          )}
        </div>
      </div>
    </section>
  );
}
