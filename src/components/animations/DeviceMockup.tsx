import type { ReactNode } from "react";
import { Smartphone, TabletSmartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Platform } from "@/types";

interface DeviceMockupProps {
  platform: Platform;
  title?: string;
  children: ReactNode;
  className?: string;
  compact?: boolean;
}

export function DeviceMockup({ platform, title, children, className, compact = false }: DeviceMockupProps) {
  const isIos = platform === "ios";
  return (
    <div
      className={cn(
        "border-2 border-border bg-card shadow-lg overflow-hidden transition-all duration-300",
        isIos ? "rounded-[30px]" : "rounded-[22px]",
        compact ? "w-[228px] p-2.5" : "w-[280px] p-3",
        className,
      )}
    >
      <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mb-2 px-1">
        <span className={cn("flex items-center gap-1", isIos ? "text-ios" : "text-android")}>
          {isIos ? <TabletSmartphone className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
          {title ?? (isIos ? "iOS · SwiftUI" : "Android · M3")}
        </span>
        <span>{isIos ? "20pt" : "12dp"}</span>
      </div>
      <div
        className={cn(
          "border border-zinc-800 bg-[#111114] text-zinc-100 overflow-hidden",
          isIos ? "rounded-[22px]" : "rounded-[14px]",
        )}
      >
        {isIos && <div className="mx-auto mt-2 w-14 h-3 rounded-full bg-black" />}
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}
