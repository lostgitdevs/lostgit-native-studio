"use client";

import React from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Globe,
  Home,
  MapPin,
  Menu,
  Play,
  QrCode,
  Search,
  Sparkles,
  Star,
  User,
  Volume2,
  Calendar as CalendarIcon,
} from "lucide-react";
import { resolveProps } from "@/features/editor/ops";
import { evaluateBinding } from "@/features/prototype/runtime";
import { cn } from "@/lib/utils";
import { useAssetsStore } from "@/stores/assets-store";
import type { AppComponent, Platform } from "@/types";

interface RenderComponentProps {
  component: AppComponent;
  platform: Platform;
  primaryColor: string;
  interactive?: boolean;
  showEditorPlaceholders?: boolean;
  variables?: Record<string, string>;
  childrenContent?: React.ReactNode;
  onAction?: (component: AppComponent) => void;
}

export function MobileComponentRenderer({
  component,
  platform,
  primaryColor,
  interactive = false,
  showEditorPlaceholders = false,
  variables,
  childrenContent,
  onAction,
}: RenderComponentProps) {
  const p = resolveProps(component, platform);
  const assets = useAssetsStore((s) => s.assets);
  if (p.hidden) return null;

  const isIos = platform === "ios";
  const radius = p.radius ?? (isIos ? 16 : 12);
  const opacity = p.opacity !== undefined ? p.opacity / 100 : 1;
  const hasExplicitCornerRadii =
    p.cornerTopLeft !== undefined ||
    p.cornerTopRight !== undefined ||
    p.cornerBottomLeft !== undefined ||
    p.cornerBottomRight !== undefined;
  const cornerStyle: React.CSSProperties = hasExplicitCornerRadii
    ? {
        borderTopLeftRadius: p.cornerTopLeft ?? radius,
        borderTopRightRadius: p.cornerTopRight ?? radius,
        borderBottomLeftRadius: p.cornerBottomLeft ?? radius,
        borderBottomRightRadius: p.cornerBottomRight ?? radius,
      }
    : { borderRadius: radius };

  const displayText = variables
    ? evaluateBinding(component, variables, p.text)
    : p.text;

  const shadowClass =
    p.shadow === "lg"
      ? "shadow-lg"
      : p.shadow === "md"
        ? "shadow-md"
        : p.shadow === "sm"
          ? "shadow-sm"
          : "";

  const previewFontFamily =
    p.fontFamily ??
    (isIos
      ? '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'
      : 'Roboto, "Noto Sans", system-ui, sans-serif');

  const baseStyle: React.CSSProperties = {
    opacity,
    ...cornerStyle,
    backgroundColor: p.background,
    backgroundImage: p.gradient || undefined,
    color: p.color,
    fontFamily: previewFontFamily,
    fontSize: p.fontSize,
    fontWeight: p.fontWeight,
    lineHeight: p.lineHeight ? `${p.lineHeight}` : undefined,
    letterSpacing: p.letterSpacing !== undefined ? `${p.letterSpacing}px` : undefined,
    textDecoration: p.textDecoration,
    borderWidth: p.borderWidth,
    borderColor: p.borderColor,
    borderStyle: p.borderWidth ? "solid" : undefined,
    textAlign: p.align,
    padding: p.padding,
    margin: p.margin,
    transform: p.rotation ? `rotate(${p.rotation}deg)` : undefined,
  };

  const handleTap = () => {
    if (interactive && onAction) onAction(component);
  };

  switch (component.type) {
    case "heading":
      return (
        <div
          style={baseStyle}
          className={cn(
            "flex items-center leading-tight tracking-tight truncate",
            p.align === "center" ? "justify-center" : p.align === "right" ? "justify-end" : "justify-start",
          )}
        >
          <span className="truncate">{displayText ?? "Heading"}</span>
        </div>
      );

    case "text":
      return (
        <div
          style={baseStyle}
          className={cn(
            "flex items-center leading-snug",
            p.align === "center" ? "justify-center" : p.align === "right" ? "justify-end" : "justify-start",
          )}
        >
          <span className="line-clamp-3">{displayText ?? "Text"}</span>
        </div>
      );

    case "button":
    case "payment": {
      const btnBg = p.background ?? (component.type === "payment" ? "#111114" : primaryColor);
      const btnColor = p.color ?? "#FFFFFF";
      const btnRadius = p.radius ?? (isIos ? 20 : 12);
      return (
        <button
          type="button"
          onClick={handleTap}
          style={{
            ...baseStyle,
            backgroundColor: btnBg,
            color: btnColor,
            borderRadius: btnRadius,
          }}
          className={cn(
            "w-full h-full flex items-center justify-center gap-2 font-medium text-sm transition-transform active:scale-[0.98]",
            !isIos && "shadow-sm",
            shadowClass,
          )}
        >
          {component.type === "payment" && <CreditCard className="h-4 w-4" />}
          <span className="truncate">
            {displayText ?? (component.type === "payment" ? (isIos ? "Apple Pay" : "Google Pay") : "Continue")}
          </span>
        </button>
      );
    }

    case "icon":
      return (
        <div style={baseStyle} className="w-full h-full flex items-center justify-center">
          <Star className="h-5 w-5" style={{ color: p.color ?? primaryColor }} />
        </div>
      );

    case "image": {
      const linkedAsset = p.assetId ? assets.find((a) => a.id === p.assetId) : undefined;
      const imageSrc = p.src || linkedAsset?.dataUrl;
      return (
        <div
          onClick={handleTap}
          style={{ ...baseStyle, borderRadius: radius }}
          className="w-full h-full overflow-hidden border border-[var(--app-border)] bg-gradient-to-br from-primary/20 via-[var(--app-fill)] to-info/20 flex items-center justify-center"
        >
          {imageSrc ? (
            <img src={imageSrc} alt={component.name} className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-1 text-[10px] font-mono text-[var(--app-muted)]">
              <Sparkles className="h-4 w-4 opacity-70" />
              <span>MEDIA</span>
            </div>
          )}
        </div>
      );
    }

    case "divider":
      return <div className="w-full h-px bg-[var(--app-border)] my-auto" />;

    case "spacer":
      return <div className="w-full h-full" />;

    case "card":
    case "container":
    case "row":
    case "column":
    case "stack":
    case "grid":
    case "scroll":
    case "safearea": {
      const autoLayout =
        p.autoLayout ??
        (component.type === "row"
          ? "horizontal"
          : component.type === "column"
            ? "vertical"
            : component.type === "grid"
              ? "grid"
              : "none");

      const isEmptyChildren =
        childrenContent === undefined ||
        childrenContent === null ||
        (Array.isArray(childrenContent) && childrenContent.every((c) => c === null || c === undefined));

      const alignClass =
        p.alignItems === "center"
          ? "items-center"
          : p.alignItems === "end"
            ? "items-end"
            : p.alignItems === "stretch"
              ? "items-stretch"
              : autoLayout === "horizontal"
                ? "items-center"
                : "items-start";

      const justifyClass =
        p.justifyContent === "center"
          ? "justify-center"
          : p.justifyContent === "end"
            ? "justify-end"
            : p.justifyContent === "between"
              ? "justify-between"
              : "justify-start";

      const layoutClass =
        autoLayout === "grid" || component.type === "grid"
          ? "grid"
          : autoLayout === "horizontal"
            ? `flex flex-row ${alignClass} ${justifyClass} ${p.flexWrap ? "flex-wrap" : ""}`
            : autoLayout === "vertical"
              ? `flex flex-col ${alignClass} ${justifyClass}`
              : "relative";

      const overflowClass =
        component.type === "scroll" || p.overflow === "scroll"
          ? "overflow-y-auto"
          : p.overflow === "visible"
            ? "overflow-visible"
            : "overflow-hidden";

      return (
        <div
          style={{
            ...baseStyle,
            backgroundColor: p.background ?? (showEditorPlaceholders && isEmptyChildren ? "rgba(139, 92, 246, 0.04)" : "var(--app-surface)"),
            borderColor: p.borderColor ?? (showEditorPlaceholders && isEmptyChildren ? "rgba(167, 139, 250, 0.45)" : "var(--app-border)"),
            borderWidth: p.borderWidth ?? 1,
            borderStyle: showEditorPlaceholders && isEmptyChildren ? "dashed" : "solid",
            ...cornerStyle,
            gap: p.gap ?? 12,
            padding: p.padding ?? 10,
            gridTemplateColumns:
              autoLayout === "grid" || component.type === "grid"
                ? `repeat(${Math.max(1, p.columns ?? 2)}, minmax(0, 1fr))`
                : undefined,
          }}
          className={cn("w-full h-full", overflowClass, layoutClass, shadowClass)}
        >
          {isEmptyChildren && showEditorPlaceholders ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-center pointer-events-none select-none gap-0.5 px-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-primary/90">
                {component.type}
              </span>
              <span className="text-[9px] text-[var(--app-muted)]">
                {autoLayout === "horizontal"
                  ? `Row · ${p.gap ?? 12}px gap`
                  : autoLayout === "vertical"
                    ? `Column · ${p.gap ?? 12}px gap`
                    : autoLayout === "grid"
                      ? `Grid · ${p.columns ?? 2} cols`
                      : "Drop components here"}
              </span>
            </div>
          ) : (
            childrenContent
          )}
        </div>
      );
    }

    case "input":
    case "password":
      return (
        <div
          style={{
            borderRadius: p.radius ?? (isIos ? 10 : 8),
            backgroundColor: isIos ? "var(--app-fill)" : "var(--app-surface)",
            borderColor: "var(--app-border)",
          }}
          className={cn(
            "w-full h-full px-3 flex flex-col justify-center",
            isIos ? "border border-transparent" : "border",
          )}
        >
          <span className="text-[10px] text-[var(--app-muted)] leading-none mb-0.5">{displayText ?? "Field"}</span>
          <span className="text-xs text-[var(--app-fg)] opacity-75 truncate">
            {component.type === "password" ? "••••••••••••" : p.placeholder ?? "Enter value"}
          </span>
        </div>
      );

    case "checkbox":
      return (
        <div className="w-full h-full flex items-center gap-2 text-xs text-[var(--app-fg)]">
          <span
            className="h-4 w-4 rounded flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: primaryColor, borderRadius: isIos ? 999 : 4 }}
          >
            <Check className="h-3 w-3" />
          </span>
          <span className="truncate">{displayText ?? "Checkbox"}</span>
        </div>
      );

    case "radio":
      return (
        <div className="w-full h-full flex items-center gap-2 text-xs text-[var(--app-fg)]">
          <span
            className="h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0"
            style={{ borderColor: primaryColor }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
          </span>
          <span className="truncate">{displayText ?? "Option"}</span>
        </div>
      );

    case "switch":
      return (
        <div className="w-full h-full flex items-center justify-between gap-2 px-1 text-xs text-[var(--app-fg)]">
          <span className="truncate">{displayText ?? "Toggle"}</span>
          <span
            className={cn(
              "inline-flex items-center p-0.5 rounded-full transition-colors shrink-0",
              isIos ? "w-10 h-6" : "w-11 h-6",
            )}
            style={{ backgroundColor: p.color ?? primaryColor }}
          >
            <span className="ml-auto h-5 w-5 rounded-full bg-white shadow-sm" />
          </span>
        </div>
      );

    case "dropdown":
    case "datepicker":
    case "timepicker": {
      const Trailing =
        component.type === "datepicker" ? CalendarIcon : component.type === "timepicker" ? Clock : ChevronDown;
      return (
        <div
          style={{ borderRadius: p.radius ?? (isIos ? 10 : 8) }}
          className="w-full h-full px-3 border border-[var(--app-border)] bg-[var(--app-surface)] flex items-center justify-between text-xs"
        >
          <span className="text-[var(--app-muted)] truncate">{p.placeholder ?? displayText ?? "Select"}</span>
          <Trailing className="h-3.5 w-3.5 text-[var(--app-muted)] shrink-0" />
        </div>
      );
    }

    case "slider":
      return (
        <div className="w-full h-full flex items-center px-1">
          <div className="w-full h-1.5 rounded-full bg-[var(--app-fill)] relative">
            <div className="h-1.5 w-3/5 rounded-full" style={{ backgroundColor: p.color ?? primaryColor }} />
            <div
              className="h-4 w-4 rounded-full bg-white border shadow absolute top-1/2 -translate-y-1/2"
              style={{ left: "58%", borderColor: p.color ?? primaryColor }}
            />
          </div>
        </div>
      );

    case "otp":
      return (
        <div className="w-full h-full grid grid-cols-6 gap-1.5">
          {["4", "8", "2", "", "", ""].map((digit, idx) => (
            <div
              key={idx}
              className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] flex items-center justify-center text-sm font-mono font-semibold text-[var(--app-fg)]"
            >
              {digit || "•"}
            </div>
          ))}
        </div>
      );

    case "appbar":
      return (
        <div
          className={cn(
            "w-full h-full px-4 flex items-center border-b border-[var(--app-border)] bg-[var(--app-surface)]",
            isIos ? "justify-center relative" : "justify-between",
          )}
        >
          {!isIos && <Menu className="h-4 w-4 text-[var(--app-fg)]" />}
          <span className={cn("font-semibold text-sm text-[var(--app-fg)] truncate", isIos ? "" : "ml-3 mr-auto")}>
            {displayText ?? "App"}
          </span>
          <Search className={cn("h-4 w-4 text-[var(--app-muted)]", isIos && "absolute right-4")} />
        </div>
      );

    case "bottomnav": {
      const items = p.items ?? ["Home", "Explore", "Profile"];
      const active = p.active ?? 0;
      const icons = [Home, Search, User];
      return (
        <div className="w-full h-full px-2 border-t border-[var(--app-border)] bg-[var(--app-surface)] flex items-center justify-around">
          {items.slice(0, 4).map((item, idx) => {
            const NavIcon = icons[idx % icons.length] ?? Home;
            const isActive = idx === active;
            return (
              <button
                type="button"
                key={item + idx}
                onClick={handleTap}
                className="flex flex-col items-center gap-0.5 text-[10px] font-medium px-2 py-1 rounded-full"
                style={{ color: isActive ? p.color ?? primaryColor : "var(--app-muted)" }}
              >
                <span className={cn("px-3 py-0.5 rounded-full", !isIos && isActive && "bg-primary/15")}>
                  <NavIcon className="h-4 w-4" />
                </span>
                <span>{item}</span>
              </button>
            );
          })}
        </div>
      );
    }

    case "tabs": {
      const items = p.items ?? ["First", "Second", "Third"];
      const active = p.active ?? 0;
      return (
        <div
          className={cn(
            "w-full h-full flex items-center gap-1 p-1",
            isIos ? "bg-[var(--app-fill)] rounded-lg" : "border-b border-[var(--app-border)]",
          )}
        >
          {items.slice(0, 4).map((item, idx) => {
            const isActive = idx === active;
            return (
              <div
                key={item + idx}
                className={cn(
                  "flex-1 h-full flex items-center justify-center text-xs font-medium truncate px-2",
                  isIos && isActive && "bg-[var(--app-surface)] rounded-md shadow-xs text-[var(--app-fg)]",
                  !isIos && isActive && "border-b-2 text-[var(--app-fg)]",
                  !isActive && "text-[var(--app-muted)]",
                )}
                style={!isIos && isActive ? { borderColor: p.color ?? primaryColor } : undefined}
              >
                {item}
              </div>
            );
          })}
        </div>
      );
    }

    case "drawer":
    case "navrail":
      return (
        <div className="w-full h-full p-2 border border-[var(--app-border)] bg-[var(--app-surface)] rounded-lg flex flex-col gap-1.5">
          {(p.items ?? ["Home", "Orders", "Settings"]).map((item, idx) => (
            <div
              key={item}
              className={cn(
                "px-2 py-1.5 rounded text-xs truncate",
                idx === 0 ? "font-medium bg-[var(--app-fill)] text-[var(--app-fg)]" : "text-[var(--app-muted)]",
              )}
            >
              {item}
            </div>
          ))}
        </div>
      );

    case "list":
      return (
        <div
          onClick={handleTap}
          className="w-full h-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] divide-y divide-[var(--app-border)] overflow-hidden"
        >
          {(p.items ?? ["First item", "Second item", "Third item"]).slice(0, 4).map((item, idx) => (
            <div key={item + idx} className="px-3 py-2.5 flex items-center justify-between text-xs text-[var(--app-fg)]">
              <span className="truncate">{item}</span>
              <span className="text-[10px] text-[var(--app-muted)]">›</span>
            </div>
          ))}
        </div>
      );

    case "chart":
      return (
        <div className="w-full h-full flex items-end gap-1.5 px-2 py-1">
          {[36, 58, 44, 78, 64, 92, 70].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-sm opacity-85"
              style={{
                height: `${h}%`,
                backgroundColor: p.color === "#FFFFFF" ? "rgba(255,255,255,0.85)" : primaryColor,
              }}
            />
          ))}
        </div>
      );

    case "map":
      return (
        <div className="w-full h-full rounded-xl border border-[var(--app-border)] bg-[var(--app-fill)] relative overflow-hidden flex items-center justify-center">
          <div className="absolute inset-0 opacity-30 line-grid" />
          <div className="relative flex flex-col items-center gap-1">
            <MapPin className="h-5 w-5" style={{ color: primaryColor }} />
            <span className="text-[10px] font-mono text-[var(--app-muted)]">
              {isIos ? "Apple Maps" : "Google Maps"}
            </span>
          </div>
        </div>
      );

    case "video":
      return (
        <div className="w-full h-full rounded-xl bg-zinc-900 text-white flex flex-col items-center justify-center gap-1">
          <span className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center">
            <Play className="h-4 w-4 fill-white" />
          </span>
          <span className="text-[10px] font-mono opacity-75">VIDEO PLAYER</span>
        </div>
      );

    case "audio":
      return (
        <div className="w-full h-full px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] flex items-center gap-2.5">
          <Volume2 className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
          <div className="flex-1 h-1.5 rounded-full bg-[var(--app-fill)] overflow-hidden">
            <div className="h-full w-1/2 rounded-full" style={{ backgroundColor: primaryColor }} />
          </div>
          <span className="text-[10px] font-mono text-[var(--app-muted)]">01:24</span>
        </div>
      );

    case "calendar":
      return (
        <div className="w-full h-full p-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold text-[var(--app-fg)]">December 2026</div>
          <div className="grid grid-cols-7 gap-1 text-[10px] text-center text-[var(--app-muted)]">
            {Array.from({ length: 21 }, (_, idx) => (
              <span
                key={idx}
                className={cn("py-0.5 rounded", idx === 11 && "text-white font-semibold")}
                style={idx === 11 ? { backgroundColor: primaryColor } : undefined}
              >
                {idx + 1}
              </span>
            ))}
          </div>
        </div>
      );

    case "qr":
      return (
        <div className="w-full h-full rounded-xl border border-[var(--app-border)] bg-white text-zinc-900 flex items-center justify-center">
          <QrCode className="h-16 w-16" />
        </div>
      );

    case "camera":
      return (
        <div className="w-full h-full rounded-xl bg-zinc-950 text-zinc-200 flex flex-col items-center justify-center gap-1.5">
          <Camera className="h-6 w-6" />
          <span className="text-[10px] font-mono opacity-75">CAMERA PREVIEW</span>
        </div>
      );

    case "webview":
      return (
        <div className="w-full h-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col items-center justify-center gap-1">
          <Globe className="h-5 w-5 text-[var(--app-muted)]" />
          <span className="text-[10px] font-mono text-[var(--app-muted)]">Embedded WebView</span>
        </div>
      );

    default:
      return null;
  }
}
