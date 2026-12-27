"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const DrawCanvas = dynamic(() => import("@/components/studio/draw-canvas"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 p-6 space-y-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-[480px] w-full rounded-2xl" />
    </div>
  ),
});

export default function StudioDrawPage() {
  return <DrawCanvas />;
}
