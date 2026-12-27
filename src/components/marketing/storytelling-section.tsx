"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import {
  CheckCircle2,
  Hammer,
  Layers,
  MousePointerClick,
  Rocket,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnimationPreference } from "@/hooks/useAnimationPreference";
import { ensureGsapPlugins, gsap, ScrollTrigger, useGSAP } from "@/lib/animations/gsap";
import { cn } from "@/lib/utils";
import { useExperienceStore } from "@/stores/experienceStore";

const StoryStageScene = dynamic(() => import("@/components/three/scenes/StoryStageScene"), {
  ssr: false,
  loading: () => <Skeleton className="h-[340px] sm:h-[420px] w-full rounded-2xl" />,
});

const stages = [
  {
    id: "describe",
    num: "01",
    title: "The Idea — Describe",
    subtitle: "Prompt-to-schema intent (Demo)",
    desc: 'Sample prompt: "Build a modern shopping app for Android and iOS."',
    icon: Sparkles,
    progress: 0.08,
    screenIdx: 1,
  },
  {
    id: "generate",
    num: "02",
    title: "AI to Application — Generate",
    subtitle: "Structured component tree",
    desc: "Prompts resolve into navigation, product cards, inputs, and layout containers on both screens.",
    icon: Layers,
    progress: 0.2,
    screenIdx: 2,
  },
  {
    id: "customize",
    num: "03",
    title: "Application Assembly — Explode",
    subtitle: "3D UI layer separation",
    desc: "Inspect how screen glass, navigation, cards, and action layers assemble inside native devices.",
    icon: MousePointerClick,
    progress: 0.31,
    screenIdx: 3,
  },
  {
    id: "adapt",
    num: "04",
    title: "One Project, Two Platforms",
    subtitle: "Android M3 + iOS HIG overrides",
    desc: "Shared data connects both devices while platform overrides tailor Material 3 and SwiftUI controls.",
    icon: Smartphone,
    progress: 0.56,
    screenIdx: 4,
  },
  {
    id: "build",
    num: "05",
    title: "Native Code & Build",
    subtitle: "Kotlin Compose, SwiftUI & Build Queue",
    desc: "Compile complete Gradle Kotlin DSL and SwiftUI XcodeGen archives and track durable cloud runner stages.",
    icon: Hammer,
    progress: 0.82,
    screenIdx: 6,
  },
  {
    id: "publish",
    num: "06",
    title: "Release Preparation — Publish",
    subtitle: "Pre-flight checklists & artifact links",
    desc: "Validate Google Play and Apple TestFlight readiness checklists and share expiring download links.",
    icon: Rocket,
    progress: 0.96,
    screenIdx: 7,
  },
] as const;

export function StorytellingSection() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const { reducedMotion } = useAnimationPreference();
  const setScrollProgress = useExperienceStore((s) => s.setScrollProgress);
  const setActiveScreenIndex = useExperienceStore((s) => s.setActiveScreenIndex);

  useGSAP(
    () => {
      if (reducedMotion || !containerRef.current) return;
      ensureGsapPlugins();
      const mm = gsap.matchMedia();

      mm.add("(min-width: 1024px)", () => {
        const trigger = ScrollTrigger.create({
          trigger: containerRef.current,
          start: "top center",
          end: "bottom center",
          scrub: true,
          onUpdate: (self) => {
            setScrollProgress(self.progress);
          },
        });

        const stepEls = containerRef.current?.querySelectorAll("[data-story-step]");
        stepEls?.forEach((el, idx) => {
          ScrollTrigger.create({
            trigger: el,
            start: "top 55%",
            end: "bottom 45%",
            onEnter: () => {
              setActiveIdx(idx);
              const st = stages[idx];
              if (st) setActiveScreenIndex(st.screenIdx);
            },
            onEnterBack: () => {
              setActiveIdx(idx);
              const st = stages[idx];
              if (st) setActiveScreenIndex(st.screenIdx);
            },
          });
        });

        return () => trigger.kill();
      });

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [reducedMotion] },
  );

  const active = stages[activeIdx] ?? stages[0];

  const selectStage = (idx: number) => {
    setActiveIdx(idx);
    const st = stages[idx];
    if (st) {
      setScrollProgress(st.progress);
      setActiveScreenIndex(st.screenIdx);
    }
  };

  return (
    <section
      ref={containerRef}
      data-section="storytelling"
      className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border"
    >
      <div className="max-w-2xl mb-12 space-y-3">
        <div className="eyebrow">Cinematic 3D product story</div>
        <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          From an idea to a native application.
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground">
          Scroll or click any stage to drive the 3D camera, exploded device assembly, and screen transitions (interactive demonstration).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-3">
          {stages.map((st, idx) => {
            const Icon = st.icon;
            const isActive = idx === activeIdx;
            return (
              <button
                key={st.id}
                type="button"
                data-story-step
                onClick={() => selectStage(idx)}
                className={cn(
                  "w-full text-left rounded-2xl border p-4 sm:p-5 transition-all duration-200",
                  isActive
                    ? "border-primary bg-card shadow-sm"
                    : "border-border bg-subtle/60 opacity-80 hover:opacity-100",
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-primary">{st.num}</span>
                    <span className="font-semibold text-sm">{st.title}</span>
                  </div>
                  <Icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-muted-foreground")} />
                </div>
                <div className="text-xs font-mono text-muted-foreground">{st.subtitle}</div>
                <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{st.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-3">
          <StoryStageScene />
          <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
              <span className="font-medium">{active.title}</span>
            </div>
            <Badge variant="outline" className="text-[10px] font-mono">
              Stage {active.num}/06 · Demo
            </Badge>
          </div>
        </div>
      </div>
    </section>
  );
}
