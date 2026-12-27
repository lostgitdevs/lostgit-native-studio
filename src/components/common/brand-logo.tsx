import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "full" | "compact" | "icon";
  showSubline?: boolean;
  href?: string;
  className?: string;
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-7 w-7 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" className="fill-foreground dark:fill-[#111114]" />
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="7.5"
        className="stroke-border"
      />
      {/* Interconnected G / mobile frame layer */}
      <rect
        x="11.5"
        y="6.5"
        width="14"
        height="14"
        rx="3.5"
        className="stroke-background/45 dark:stroke-foreground/35"
        strokeWidth="2"
      />
      {/* L spine + base */}
      <path
        d="M8 9v11.5A3.5 3.5 0 0 0 11.5 24H23"
        className="stroke-background dark:stroke-foreground"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Active module node */}
      <rect x="15.5" y="11.5" width="6" height="6" rx="1.6" fill="#8B5CF6" />
    </svg>
  );
}

export function BrandLogo({ variant = "full", showSubline = false, href = "/", className }: BrandLogoProps) {
  const inner = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <BrandMark />
      {variant !== "icon" && (
        <span className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-foreground">
            LostGit <span className="text-muted-foreground font-medium">Studio</span>
          </span>
          {showSubline && variant === "full" && (
            <span className="mt-0.5 text-[10px] font-mono tracking-wider text-faint uppercase">
              by LostGit Solutions
            </span>
          )}
        </span>
      )}
    </span>
  );

  if (!href) return inner;
  return (
    <Link href={href} className="inline-flex items-center rounded-md focus-visible:outline-none">
      {inner}
    </Link>
  );
}
