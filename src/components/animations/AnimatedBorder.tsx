import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AnimatedBorder({
  children,
  className,
  active = true,
}: {
  children: ReactNode;
  className?: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative rounded-2xl p-[1px]",
        active
          ? "bg-gradient-to-br from-primary/50 via-border to-info/40"
          : "bg-border",
        className,
      )}
    >
      <div className="rounded-[15px] bg-card h-full w-full">{children}</div>
    </div>
  );
}
