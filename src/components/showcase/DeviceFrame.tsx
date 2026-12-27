import type { ReactNode } from "react";
import { Smartphone, TabletSmartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Platform } from "@/types";

export interface DeviceFrameProps {
  platform: Platform;
  mode?: "light" | "dark";
  label?: string;
  children: ReactNode;
  className?: string;
}

/** Phase 03-ready CSS/SVG device frame shell separating hardware chrome from screen content. */
export function DeviceFrame({ platform, mode = "dark", label, children, className }: DeviceFrameProps) {
  const isIos = platform === "ios";
  return (
    <div
      data-device-frame={platform}
      className={cn(
        "border-2 border-border bg-card shadow-xl overflow-hidden transition-colors",
        isIos ? "rounded-[32px]" : "rounded-[22px]",
        className,
      )}
    >
      <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
        <span className={cn("flex items-center gap-1.5", isIos ? "text-ios" : "text-android")}>
          {isIos ? <TabletSmartphone className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
          {label ?? (isIos ? "iOS · SwiftUI" : "Android · Compose")}
        </span>
        <span>{isIos ? "HIG" : "M3"}</span>
      </div>
      <div
        className={cn(
          "mx-2.5 mb-2.5 border overflow-hidden",
          isIos ? "rounded-[24px]" : "rounded-[14px]",
          mode === "dark" ? "bg-[#111114] text-zinc-100 border-zinc-800" : "bg-white text-zinc-900 border-zinc-200",
        )}
      >
        {isIos && <div className="mx-auto mt-2 w-14 h-3 rounded-full bg-black" />}
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}
