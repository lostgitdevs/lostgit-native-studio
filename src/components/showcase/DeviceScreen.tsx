import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Platform } from "@/types";

export interface DeviceScreenProps {
  platform: Platform;
  title: string;
  subtitle?: string;
  primaryColor: string;
  ctaLabel: string;
  mode?: "light" | "dark";
  children?: ReactNode;
}

/** Platform-aware demo screen content slot, decoupled from 2D/3D device frame rendering. */
export function DeviceScreen({
  platform,
  title,
  subtitle,
  primaryColor,
  ctaLabel,
  mode = "dark",
  children,
}: DeviceScreenProps) {
  const isIos = platform === "ios";
  const muted = mode === "dark" ? "text-zinc-400" : "text-zinc-500";
  const cardBg = mode === "dark" ? "bg-zinc-900/80 border-zinc-800" : "bg-zinc-50 border-zinc-200";

  return (
    <div className="space-y-2.5 text-left">
      <div className={cn("p-3 border", isIos ? "rounded-2xl" : "rounded-xl", cardBg)}>
        <div className={cn("text-[10px] font-mono uppercase", muted)}>
          {isIos ? "NavigationStack" : "Material 3 Card"}
        </div>
        <div className="text-xs font-semibold mt-0.5">{title}</div>
        {subtitle && <div className={cn("text-[11px] mt-0.5", muted)}>{subtitle}</div>}
      </div>
      {children}
      <div
        style={{ backgroundColor: primaryColor, borderRadius: isIos ? "20px" : "12px" }}
        className="w-full py-2 text-center text-xs font-semibold text-white transition-all"
      >
        {ctaLabel}
      </div>
    </div>
  );
}
