"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HexAlphaColorPicker } from "react-colorful";
import { Check, Copy, GripHorizontal, Pipette, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { safeGetStorageItem, safeSetStorageItem } from "@/lib/storage/safeStorage";
import { cn } from "@/lib/utils";

const RECENT_COLORS_KEY = "lostgit-recent-colors";

interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function normalizeToHex8(raw: string | undefined, fallback = "#8B5CF6"): string {
  if (!raw || raw === "transparent") return fallback;
  const val = raw.trim();
  const hexMatch = val.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (hexMatch) {
    const h = hexMatch[1]!;
    if (h.length === 3) {
      return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}FF`.toUpperCase();
    }
    if (h.length === 6) return `#${h}FF`.toUpperCase();
    return `#${h}`.toUpperCase();
  }
  const rgbaMatch = val.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (rgbaMatch) {
    const r = clampByte(Number(rgbaMatch[1])).toString(16).padStart(2, "0");
    const g = clampByte(Number(rgbaMatch[2])).toString(16).padStart(2, "0");
    const b = clampByte(Number(rgbaMatch[3])).toString(16).padStart(2, "0");
    const alpha = rgbaMatch[4] !== undefined ? Math.max(0, Math.min(1, Number(rgbaMatch[4]))) : 1;
    const a = clampByte(alpha * 255).toString(16).padStart(2, "0");
    return `#${r}${g}${b}${a}`.toUpperCase();
  }
  return fallback;
}

function hexToRgba(hexInput: string): RgbaColor {
  const full = normalizeToHex8(hexInput, "#8B5CF6FF").slice(1);
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
    a: Math.round((parseInt(full.slice(6, 8), 16) / 255) * 100) / 100,
  };
}

function rgbaToCss(c: RgbaColor): string {
  if (c.a >= 0.995) {
    return `#${clampByte(c.r).toString(16).padStart(2, "0")}${clampByte(c.g).toString(16).padStart(2, "0")}${clampByte(c.b).toString(16).padStart(2, "0")}`.toUpperCase();
  }
  const aByte = clampByte(c.a * 255).toString(16).padStart(2, "0");
  return `#${clampByte(c.r).toString(16).padStart(2, "0")}${clampByte(c.g).toString(16).padStart(2, "0")}${clampByte(c.b).toString(16).padStart(2, "0")}${aByte}`.toUpperCase();
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number, a = 1): string {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r: number;
  let g: number;
  let b: number;
  if (sn === 0) {
    r = g = b = ln;
  } else {
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    r = hue2rgb(p, q, hn + 1 / 3);
    g = hue2rgb(p, q, hn);
    b = hue2rgb(p, q, hn - 1 / 3);
  }
  return rgbaToCss({ r: r * 255, g: g * 255, b: b * 255, a });
}

export interface ColorPickerFieldProps {
  label: string;
  value?: string;
  fallbackColor?: string;
  projectSwatches?: string[];
  onChangeLive: (nextValue: string | undefined) => void;
  onBeginTransaction?: (label: string) => void;
  onCommitTransaction?: () => void;
  overrideSlot?: React.ReactNode;
}

export const ColorPickerField = memo(function ColorPickerField({
  label,
  value,
  fallbackColor = "#8B5CF6",
  projectSwatches = ["#8B5CF6", "#A78BFA", "#2563EB", "#10B981", "#F59E0B", "#EF4444", "#09090B", "#FFFFFF"],
  onChangeLive,
  onBeginTransaction,
  onCommitTransaction,
  overrideSlot,
}: ColorPickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [formatTab, setFormatTab] = useState<"hex" | "rgb" | "hsl">("hex");
  const [textDraft, setTextDraft] = useState<string>(value ?? "");
  const [isEditingText, setIsEditingText] = useState(false);
  const [recentColors, setRecentColors] = useState<string[]>(() => {
    try {
      const saved = safeGetStorageItem(RECENT_COLORS_KEY);
      return saved ? (JSON.parse(saved) as string[]) : ["#8B5CF6", "#22C55E", "#F4F4F5"];
    } catch {
      return ["#8B5CF6", "#22C55E", "#F4F4F5"];
    }
  });
  const [copied, setCopied] = useState(false);
  const [popoverOffset, setPopoverOffset] = useState({ x: 0, y: 0 });
  const initialValueOnOpenRef = useRef<string | undefined>(value);
  const draggingPickerRef = useRef(false);

  const effectiveHex = useMemo(() => {
    if (!value || value === "transparent") return fallbackColor;
    const norm = normalizeToHex8(value, fallbackColor);
    return norm;
  }, [value, fallbackColor]);

  const rgba = useMemo(() => hexToRgba(effectiveHex), [effectiveHex]);
  const hsl = useMemo(() => rgbToHsl(rgba.r, rgba.g, rgba.b), [rgba]);

  useEffect(() => {
    if (!isEditingText) {
      setTextDraft(value ?? "");
    }
  }, [value, isEditingText]);

  const pushRecentColor = useCallback((hex: string) => {
    if (!hex || hex === "transparent") return;
    setRecentColors((prev) => {
      const next = [hex, ...prev.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 8);
      safeSetStorageItem(RECENT_COLORS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const handlePickerChange = useCallback(
    (nextHex: string) => {
      const formatted = nextHex.toUpperCase();
      setTextDraft(formatted);
      onChangeLive(formatted);
    },
    [onChangeLive],
  );

  const handlePickerPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      if (!draggingPickerRef.current) {
        draggingPickerRef.current = true;
        onBeginTransaction?.(`Update ${label}`);
      }
    },
    [label, onBeginTransaction],
  );

  const handlePickerPointerUp = useCallback(() => {
    if (draggingPickerRef.current) {
      draggingPickerRef.current = false;
      onCommitTransaction?.();
      if (value) pushRecentColor(value);
    }
  }, [onCommitTransaction, pushRecentColor, value]);

  useEffect(() => {
    if (!open) return;
    const onGlobalUp = () => {
      if (draggingPickerRef.current) {
        draggingPickerRef.current = false;
        onCommitTransaction?.();
      }
    };
    window.addEventListener("pointerup", onGlobalUp);
    return () => window.removeEventListener("pointerup", onGlobalUp);
  }, [open, onCommitTransaction]);

  const commitTextDraft = useCallback(() => {
    setIsEditingText(false);
    const trimmed = textDraft.trim();
    if (!trimmed) {
      onChangeLive(undefined);
      return;
    }
    if (trimmed.toLowerCase() === "transparent") {
      onChangeLive("transparent");
      return;
    }
    const withHash = /^[0-9a-fA-F]{3,8}$/.test(trimmed) ? `#${trimmed}` : trimmed;
    const normalized = normalizeToHex8(withHash, "");
    if (normalized) {
      const out = normalized.endsWith("FF") ? normalized.slice(0, 7) : normalized;
      setTextDraft(out);
      onChangeLive(out);
      pushRecentColor(out);
    } else {
      setTextDraft(value ?? "");
    }
  }, [onChangeLive, pushRecentColor, textDraft, value]);

  const handleHeaderDrag = (e: React.PointerEvent) => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...popoverOffset };
    const onMove = (ev: PointerEvent) => {
      setPopoverOffset({ x: orig.x + (ev.clientX - startX), y: orig.y + (ev.clientY - startY) });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleEyeDropper = async () => {
    if (typeof window === "undefined" || !("EyeDropper" in window)) return;
    try {
      const EyeDropperCtor = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
      const picked = await new EyeDropperCtor().open();
      if (picked?.sRGBHex) {
        onBeginTransaction?.(`Pick ${label}`);
        onChangeLive(picked.sRGBHex.toUpperCase());
        onCommitTransaction?.();
        pushRecentColor(picked.sRGBHex.toUpperCase());
      }
    } catch {
      // User cancelled eyedropper
    }
  };

  const displayChipBg = value === "transparent" ? "transparent" : (value || fallbackColor);

  return (
    <div className="space-y-1">
      <div className="flex items-center">
        <Label className="text-[11px]">{label}</Label>
        {overrideSlot}
      </div>
      <div className="flex gap-1.5 items-center">
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              initialValueOnOpenRef.current = value;
              setPopoverOffset({ x: 0, y: 0 });
            } else {
              handlePickerPointerUp();
            }
            setOpen(nextOpen);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="h-7 w-7 rounded-md border border-border shrink-0 shadow-xs relative overflow-hidden"
              style={{ backgroundColor: displayChipBg }}
              aria-label={`Pick ${label}`}
            >
              {value === "transparent" && (
                <span className="absolute inset-0 bg-[linear-gradient(45deg,#333_25%,transparent_25%,transparent_75%,#333_75%)] bg-[length:8px_8px]" />
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="left"
            align="start"
            collisionPadding={16}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.nativeEvent.stopPropagation();
            }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                onChangeLive(initialValueOnOpenRef.current);
                setOpen(false);
              }
            }}
            style={{
              transform: popoverOffset.x || popoverOffset.y ? `translate(${popoverOffset.x}px, ${popoverOffset.y}px)` : undefined,
            }}
            className="w-64 p-3 space-y-2.5 bg-surface border border-border shadow-2xl z-50"
          >
            <div
              onPointerDown={handleHeaderDrag}
              className="flex items-center justify-between gap-2 pb-1.5 border-b border-border cursor-move select-none"
            >
              <span className="text-[11px] font-medium flex items-center gap-1.5 text-muted-foreground">
                <GripHorizontal className="h-3 w-3" /> {label}
              </span>
              <div className="flex items-center gap-1">
                {typeof window !== "undefined" && "EyeDropper" in window && (
                  <button
                    type="button"
                    onClick={() => void handleEyeDropper()}
                    className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground"
                    title="Eyedropper"
                    aria-label="Pick color from screen"
                  >
                    <Pipette className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onChangeLive(undefined);
                    setTextDraft("");
                  }}
                  className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground"
                  title="Reset color to Auto"
                  aria-label="Reset color"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div
              onPointerDown={handlePickerPointerDown}
              onPointerUp={handlePickerPointerUp}
              onPointerCancel={handlePickerPointerUp}
              className="lostgit-color-picker"
            >
              <HexAlphaColorPicker
                color={effectiveHex}
                onChange={handlePickerChange}
                style={{ width: "100%", height: 156 }}
              />
            </div>

            {/* Previous vs Current + Copy */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center rounded border border-border overflow-hidden h-6 w-14 shrink-0" title="Previous vs Current">
                <span
                  className="flex-1 h-full"
                  style={{ backgroundColor: initialValueOnOpenRef.current ?? fallbackColor }}
                />
                <span
                  className="flex-1 h-full"
                  style={{ backgroundColor: displayChipBg }}
                />
              </div>
              <div className="flex gap-1">
                {(["hex", "rgb", "hsl"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFormatTab(m)}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-mono uppercase",
                      formatTab === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-hover",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(value ?? fallbackColor);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1200);
                }}
                className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground"
                title="Copy color"
                aria-label="Copy color value"
              >
                {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>

            {formatTab === "hex" && (
              <div className="grid grid-cols-3 gap-1.5">
                <Input
                  value={textDraft}
                  onFocus={() => setIsEditingText(true)}
                  onChange={(e) => {
                    setTextDraft(e.target.value);
                    const candidate = e.target.value.trim();
                    if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(candidate)) {
                      onChangeLive(candidate.toUpperCase());
                    }
                  }}
                  onBlur={commitTextDraft}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitTextDraft();
                  }}
                  placeholder="#8B5CF6"
                  aria-label={`${label} hex color`}
                  className="col-span-2 h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={Math.round(rgba.a * 100)}
                  onChange={(e) => {
                    const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100;
                    onChangeLive(rgbaToCss({ ...rgba, a: pct }));
                  }}
                  className="h-7 text-[11px] font-mono"
                  aria-label="Alpha percent"
                />
              </div>
            )}

            {formatTab === "rgb" && (
              <div className="grid grid-cols-4 gap-1">
                {(["r", "g", "b"] as const).map((ch) => (
                  <Input
                    key={ch}
                    type="number"
                    min={0}
                    max={255}
                    value={rgba[ch]}
                    onChange={(e) => onChangeLive(rgbaToCss({ ...rgba, [ch]: clampByte(Number(e.target.value) || 0) }))}
                    className="h-7 text-[11px] font-mono px-1.5"
                    aria-label={ch.toUpperCase()}
                  />
                ))}
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={Math.round(rgba.a * 100)}
                  onChange={(e) => onChangeLive(rgbaToCss({ ...rgba, a: Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100 }))}
                  className="h-7 text-[11px] font-mono px-1.5"
                  aria-label="Alpha"
                />
              </div>
            )}

            {formatTab === "hsl" && (
              <div className="grid grid-cols-3 gap-1">
                <Input
                  type="number"
                  min={0}
                  max={360}
                  value={hsl.h}
                  onChange={(e) => onChangeLive(hslToHex(Number(e.target.value) || 0, hsl.s, hsl.l, rgba.a))}
                  className="h-7 text-[11px] font-mono px-1.5"
                  aria-label="Hue"
                />
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.s}
                  onChange={(e) => onChangeLive(hslToHex(hsl.h, Number(e.target.value) || 0, hsl.l, rgba.a))}
                  className="h-7 text-[11px] font-mono px-1.5"
                  aria-label="Saturation"
                />
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.l}
                  onChange={(e) => onChangeLive(hslToHex(hsl.h, hsl.s, Number(e.target.value) || 0, rgba.a))}
                  className="h-7 text-[11px] font-mono px-1.5"
                  aria-label="Lightness"
                />
              </div>
            )}

            {/* Saved & Recent Swatches */}
            <div className="space-y-1.5 pt-1 border-t border-border">
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => onChangeLive("transparent")}
                  className="h-5 px-1.5 rounded border border-border text-[9px] font-mono hover:bg-hover"
                >
                  Transparent
                </button>
                {projectSwatches.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => {
                      onChangeLive(sw);
                      pushRecentColor(sw);
                    }}
                    className="h-5 w-5 rounded border border-border"
                    style={{ backgroundColor: sw }}
                    aria-label={`Swatch ${sw}`}
                  />
                ))}
              </div>
              {recentColors.length > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-mono text-muted-foreground mr-1">Recent</span>
                  {recentColors.slice(0, 6).map((rc) => (
                    <button
                      key={rc}
                      type="button"
                      onClick={() => onChangeLive(rc)}
                      className="h-4 w-4 rounded-xs border border-border"
                      style={{ backgroundColor: rc }}
                      aria-label={`Recent ${rc}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>
        <Input
          value={textDraft}
          placeholder="Auto"
          onFocus={() => setIsEditingText(true)}
          onChange={(e) => {
            setTextDraft(e.target.value);
            const candidate = e.target.value.trim();
            if (candidate === "transparent" || /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(candidate)) {
              onChangeLive(candidate);
            }
          }}
          onBlur={commitTextDraft}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") commitTextDraft();
          }}
          className="h-7 text-xs font-mono"
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => {
              onChangeLive(undefined);
              setTextDraft("");
            }}
            title="Clear value"
            aria-label={`Clear ${label}`}
          >
            <RotateCcw className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
});
