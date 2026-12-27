"use client";

import { useState } from "react";
import {
  Layers,
  MousePointerClick,
  Smartphone,
  Sparkles,
  TabletSmartphone,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type DemoScope = "shared" | "android" | "ios";

const palette = [
  { name: "Violet", hex: "#8B5CF6" },
  { name: "Cobalt", hex: "#2563EB" },
  { name: "Emerald", hex: "#059669" },
  { name: "Crimson", hex: "#E11D48" },
];

export function HeroStudioDemo() {
  const [scope, setScope] = useState<DemoScope>("shared");
  const [selectedId, setSelectedId] = useState<"hero_cta" | "auth_btn" | "card">("hero_cta");
  const [ctaText, setCtaText] = useState("Order in 20 min");
  const [accent, setAccent] = useState("#8B5CF6");
  const [androidRadius, setAndroidRadius] = useState(12);
  const [iosRadius, setIosRadius] = useState(20);
  const [prompt, setPrompt] = useState("Add Razorpay + Apple Pay checkout button");
  const [promptApplied, setPromptApplied] = useState(false);

  const handleApplyPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    setPromptApplied(true);
    setCtaText("Checkout · ₹420");
    setSelectedId("auth_btn");
  };

  return (
    <div
      data-animate="hero-studio"
      className="mt-12 rounded-2xl border border-border bg-surface shadow-[var(--shadow-float)] overflow-hidden"
    >
      {/* Studio mini top bar */}
      <div className="h-11 px-4 border-b border-border bg-elevated flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
          <span className="ml-2 text-xs font-mono text-muted-foreground hidden sm:inline">
            tiffin-kitchen.schema.json
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-background p-0.5 border border-border">
          {(["shared", "android", "ios"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setScope(mode)}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors",
                scope === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {mode === "ios" ? "iOS" : mode}
            </button>
          ))}
        </div>

        <Badge variant="outline" className="hidden md:inline-flex font-mono text-[10px]">
          Interactive Demo
        </Badge>
      </div>

      {/* 3-pane visual workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left floating component panel */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-border p-4 bg-subtle space-y-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Components</span>
            <Layers className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {[
              { id: "card" as const, label: "Featured Card" },
              { id: "hero_cta" as const, label: "Primary Button" },
              { id: "auth_btn" as const, label: "Payment CTA" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={cn(
                  "col-span-2 px-2.5 py-2 rounded-lg border text-left flex items-center justify-between transition-colors",
                  selectedId === item.id
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-2">
                  <MousePointerClick className="h-3.5 w-3.5" />
                  {item.label}
                </span>
                <span className="text-[10px] font-mono opacity-70">
                  {item.id === selectedId ? "Selected" : "Layer"}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleApplyPrompt} className="pt-2 border-t border-border space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>AI Prompt (Demo)</span>
            </div>
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="h-8 text-xs"
              aria-label="Demo AI prompt"
            />
            <Button type="submit" size="sm" variant="secondary" className="w-full h-7 text-xs">
              {promptApplied ? "Applied to both screens" : "Simulate AI update"}
            </Button>
          </form>
        </div>

        {/* Center dual-device canvas */}
        <div className="lg:col-span-6 p-6 dot-grid bg-background/60 flex flex-col sm:flex-row items-center justify-center gap-6 relative overflow-hidden">
          {/* Alignment guide indicators */}
          <div className="hidden sm:block absolute inset-x-0 top-1/2 border-t border-dashed border-primary/25 pointer-events-none" />

          {/* Android Frame */}
          {(scope === "shared" || scope === "android") && (
            <div className="w-[228px] rounded-[24px] border-2 border-border bg-card p-3 shadow-lg relative">
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mb-2 px-1">
                <span className="flex items-center gap-1 text-android">
                  <Smartphone className="h-3 w-3" /> Android · M3
                </span>
                <span>12dp</span>
              </div>
              <div className="rounded-2xl bg-[#111114] text-zinc-100 p-3 space-y-2.5 border border-zinc-800">
                <div
                  onClick={() => setSelectedId("card")}
                  className={cn(
                    "p-3 rounded-xl border transition-all cursor-pointer",
                    selectedId === "card" ? "ring-2 ring-primary border-primary" : "border-zinc-800 bg-zinc-900/70",
                  )}
                >
                  <div className="text-[10px] font-mono text-zinc-400">TIFFIN KITCHEN</div>
                  <div className="text-xs font-semibold mt-0.5">Paneer Tikka Bowl</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">20 min · Free delivery</div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedId("hero_cta")}
                  style={{ backgroundColor: accent, borderRadius: `${androidRadius}px` }}
                  className={cn(
                    "w-full py-2.5 text-xs font-medium text-white transition-all",
                    selectedId === "hero_cta" && "ring-2 ring-offset-2 ring-offset-[#111114] ring-primary",
                  )}
                >
                  {ctaText}
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedId("auth_btn")}
                  style={{ borderRadius: `${androidRadius}px` }}
                  className={cn(
                    "w-full py-2 text-[11px] font-medium border border-zinc-700 bg-zinc-900 text-zinc-100 transition-all",
                    selectedId === "auth_btn" && "ring-2 ring-primary",
                  )}
                >
                  {promptApplied ? "Pay with Google Pay / UPI" : "Continue with Google"}
                </button>
              </div>
            </div>
          )}

          {/* iOS Frame */}
          {(scope === "shared" || scope === "ios") && (
            <div className="w-[228px] rounded-[30px] border-2 border-border bg-card p-3 shadow-lg relative">
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mb-2 px-1">
                <span className="flex items-center gap-1 text-ios">
                  <TabletSmartphone className="h-3 w-3" /> iOS · SwiftUI
                </span>
                <span>20pt</span>
              </div>
              <div className="rounded-[22px] bg-[#111114] text-zinc-100 p-3 space-y-2.5 border border-zinc-800">
                <div className="mx-auto w-14 h-3 rounded-full bg-black mb-1" />
                <div
                  onClick={() => setSelectedId("card")}
                  className={cn(
                    "p-3 rounded-2xl border transition-all cursor-pointer",
                    selectedId === "card" ? "ring-2 ring-primary border-primary" : "border-zinc-800 bg-zinc-900/70",
                  )}
                >
                  <div className="text-[10px] font-mono text-zinc-400">TIFFIN KITCHEN</div>
                  <div className="text-xs font-semibold mt-0.5">Paneer Tikka Bowl</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">20 min · Free delivery</div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedId("hero_cta")}
                  style={{ backgroundColor: accent, borderRadius: `${iosRadius}px` }}
                  className={cn(
                    "w-full py-2.5 text-xs font-semibold text-white transition-all",
                    selectedId === "hero_cta" && "ring-2 ring-offset-2 ring-offset-[#111114] ring-primary",
                  )}
                >
                  {ctaText}
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedId("auth_btn")}
                  style={{ borderRadius: `${iosRadius}px` }}
                  className={cn(
                    "w-full py-2 text-[11px] font-semibold bg-white text-black transition-all",
                    selectedId === "auth_btn" && "ring-2 ring-primary",
                  )}
                >
                  {promptApplied ? "Pay with Apple Pay" : "Continue with Apple"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right live properties panel */}
        <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-border p-4 bg-subtle space-y-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Inspector</span>
            <Badge variant="secondary" className="text-[10px] font-mono capitalize">
              {scope}
            </Badge>
          </div>

          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <label htmlFor="hero-cta-label" className="text-muted-foreground">
                Button label (shared)
              </label>
              <Input
                id="hero-cta-label"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-muted-foreground block">Accent color</span>
              <div className="flex gap-2">
                {palette.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setAccent(c.hex)}
                    className={cn(
                      "h-6 w-6 rounded-full border",
                      accent === c.hex ? "ring-2 ring-foreground" : "border-transparent",
                    )}
                    style={{ backgroundColor: c.hex }}
                    aria-label={c.name}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="space-y-1">
                <span className="text-[11px] text-android font-mono">Android radius</span>
                <Input
                  type="number"
                  min={0}
                  max={28}
                  value={androidRadius}
                  onChange={(e) => setAndroidRadius(Number(e.target.value) || 0)}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] text-ios font-mono">iOS radius</span>
                <Input
                  type="number"
                  min={0}
                  max={28}
                  value={iosRadius}
                  onChange={(e) => setIosRadius(Number(e.target.value) || 0)}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
