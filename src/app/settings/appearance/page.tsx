"use client";

import { Activity, Box, Cpu, Gauge, Monitor, Moon, Sparkles, Sun, ZapOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { type QualityPreference, useExperienceStore } from "@/stores/experienceStore";
import { type MotionPreference, usePreferences } from "@/stores/preferences-store";
import { useThemeStore, type ThemeChoice } from "@/stores/theme-store";

export default function SettingsAppearancePage() {
  const { theme, setTheme } = useThemeStore();
  const { motionPreference, setMotionPreference } = usePreferences();
  const { qualityPreference, setQualityPreference } = useExperienceStore();

  const choices: { id: ThemeChoice; label: string; desc: string; icon: typeof Moon }[] = [
    { id: "dark", label: "Dark", desc: "Primary #09090B studio theme", icon: Moon },
    { id: "light", label: "Light", desc: "High-clarity daylight palette", icon: Sun },
    { id: "system", label: "System", desc: "Follow OS color scheme", icon: Monitor },
  ];

  const motionChoices: { id: MotionPreference; label: string; desc: string; icon: typeof Activity }[] = [
    { id: "system", label: "System default", desc: "Match OS prefers-reduced-motion", icon: Activity },
    { id: "full", label: "Full motion", desc: "Smooth scroll, GSAP & pointer effects", icon: Sparkles },
    { id: "reduced", label: "Reduced motion", desc: "Disable parallax, smooth scroll & tilt", icon: ZapOff },
  ];

  const qualityChoices: { id: QualityPreference; label: string; desc: string; icon: typeof Box }[] = [
    { id: "auto", label: "Automatic", desc: "Adaptive profile with FPS hysteresis", icon: Gauge },
    { id: "high", label: "High quality", desc: "Ultra PBR materials, shadows & particles", icon: Sparkles },
    { id: "balanced", label: "Balanced", desc: "Standard desktop shadows & shaders", icon: Box },
    { id: "performance", label: "Performance", desc: "Lightweight shaders & lower DPR", icon: Cpu },
    { id: "disabled", label: "Disabled", desc: "Use 2D CSS/SVG device fallback", icon: ZapOff },
  ];

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Appearance</h1>
        <p className="text-sm text-muted-foreground">
          Choose the interface theme, motion behavior, and 3D rendering quality across LostGit Studio.
        </p>
      </div>

      <div className="space-y-3">
        <div className="eyebrow">Theme</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {choices.map((c) => {
            const Icon = c.icon;
            const active = theme === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setTheme(c.id)}
                className={cn(
                  "rounded-2xl border p-5 text-left space-y-2 transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-hover",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-primary")} />
                <div className="font-semibold text-sm">{c.label}</div>
                <div className="text-xs text-muted-foreground">{c.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="eyebrow">Motion</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {motionChoices.map((m) => {
            const Icon = m.icon;
            const active = motionPreference === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMotionPreference(m.id);
                  toast.success(`Motion set to ${m.label}`);
                }}
                className={cn(
                  "rounded-2xl border p-5 text-left space-y-2 transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-hover",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-primary")} />
                <div className="font-semibold text-sm">{m.label}</div>
                <div className="text-xs text-muted-foreground">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="eyebrow">3D Experience</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {qualityChoices.map((q) => {
            const Icon = q.icon;
            const active = qualityPreference === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setQualityPreference(q.id);
                  toast.success(`3D Experience set to ${q.label}`);
                }}
                className={cn(
                  "rounded-2xl border p-4 text-left space-y-1.5 transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-hover",
                )}
              >
                <Icon className={cn("h-4 w-4", active && "text-primary")} />
                <div className="font-semibold text-sm">{q.label}</div>
                <div className="text-xs text-muted-foreground">{q.desc}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
