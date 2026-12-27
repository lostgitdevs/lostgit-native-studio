"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { Box, Layers } from "lucide-react";
import { HeroStudioDemo } from "@/components/marketing/hero-demo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { DeviceShowcase } from "./DeviceShowcase";

const HeroScene = dynamic(() => import("@/components/three/scenes/HeroScene"), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] sm:h-[520px] w-full rounded-2xl" />,
});

/**
 * Hero product showcase integrating the Phase 03 3D Android & iOS stage
 * with the interactive Phase 01/02 mini studio preview.
 */
export function ProductShowcase() {
  const ref = useRef<HTMLDivElement | null>(null);
  const progress = useScrollAnimation(ref, { start: "top bottom", end: "center center" });
  const [tab, setTab] = useState<"3d" | "studio">("3d");

  return (
    <div ref={ref} className="mt-10 space-y-4">
      <div className="flex justify-center">
        <div className="inline-flex rounded-xl border border-border bg-surface p-1 gap-1">
          <Button
            size="sm"
            variant={tab === "3d" ? "default" : "ghost"}
            className="h-7 text-xs gap-1.5"
            onClick={() => setTab("3d")}
          >
            <Box className="h-3.5 w-3.5" /> Interactive 3D Devices
          </Button>
          <Button
            size="sm"
            variant={tab === "studio" ? "default" : "ghost"}
            className="h-7 text-xs gap-1.5"
            onClick={() => setTab("studio")}
          >
            <Layers className="h-3.5 w-3.5" /> Studio Preview
          </Button>
        </div>
      </div>

      <DeviceShowcase scrollProgress={progress}>
        {tab === "3d" ? <HeroScene scrollProgress={progress} /> : <HeroStudioDemo />}
      </DeviceShowcase>
    </div>
  );
}
