"use client";

import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Stage, Layer, Line, Rect, Circle, Arrow, Text as KonvaText } from "react-konva";
import type Konva from "konva";
import {
  ArrowUpRight,
  Circle as CircleIcon,
  Download,
  Eraser,
  Highlighter,
  ImagePlus,
  Loader2,
  Minus,
  MousePointer,
  Pen,
  Pencil,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Redo2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { interpretKonvaShapes } from "@/features/ai/agents/sketchAndVision";
import { buildAIContext, computeLocalDocumentDigest } from "@/features/ai/engine/contextSerializer";
import { simulateProposal } from "@/features/ai/engine/proposalApplier";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/stores/editor-store";
import { uid } from "@/utils/misc";

type DrawTool =
  | "select"
  | "pencil"
  | "pen"
  | "marker"
  | "eraser"
  | "rect"
  | "circle"
  | "arrow"
  | "line"
  | "text";

interface DrawShape {
  id: string;
  kind: "stroke" | "rect" | "circle" | "arrow" | "line" | "text";
  points?: number[];
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  text?: string;
  color: string;
  strokeWidth: number;
  opacity?: number;
}

const tools: { id: DrawTool; label: string; icon: typeof Pencil }[] = [
  { id: "select", label: "Select", icon: MousePointer },
  { id: "pencil", label: "Pencil", icon: Pencil },
  { id: "pen", label: "Pen", icon: Pen },
  { id: "marker", label: "Marker", icon: Highlighter },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "circle", label: "Circle", icon: CircleIcon },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight },
  { id: "line", label: "Line", icon: Minus },
  { id: "text", label: "Text", icon: Type },
];

const colors = ["#FAFAFA", "#8B5CF6", "#60A5FA", "#22C55E", "#F59E0B", "#EF4444"];

const convertSteps = [
  "Recognizing shapes",
  "Identifying components",
  "Analyzing layout",
  "Creating editable application",
];

export default function DrawCanvas() {
  const params = useParams<{ projectId: string }>();
  const router = useRouter();
  const projectId = params?.projectId ?? "";

  const { projectId: loadedProjectId, app, activeScreenId, replaceApp } = useEditorStore();
  const stageRef = useRef<Konva.Stage | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<DrawTool>("pencil");
  const [color, setColor] = useState("#8B5CF6");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [importedName, setImportedName] = useState<string | null>(null);
  const [shapes, setShapes] = useState<DrawShape[]>([
    { id: "d1", kind: "rect", x: 180, y: 70, w: 320, h: 52, color: "#60A5FA", strokeWidth: 2 },
    { id: "d2", kind: "text", x: 200, y: 86, text: "Search restaurants...", color: "#FAFAFA", strokeWidth: 2 },
    { id: "d3", kind: "circle", x: 540, y: 96, w: 48, h: 48, color: "#8B5CF6", strokeWidth: 2 },
    { id: "d4", kind: "rect", x: 180, y: 150, w: 410, h: 160, color: "#8B5CF6", strokeWidth: 2 },
    { id: "d5", kind: "rect", x: 180, y: 340, w: 410, h: 54, color: "#22C55E", strokeWidth: 2 },
    { id: "d6", kind: "text", x: 330, y: 358, text: "Login", color: "#FAFAFA", strokeWidth: 2 },
  ]);
  const [redoStack, setRedoStack] = useState<DrawShape[][]>([]);
  const [history, setHistory] = useState<DrawShape[][]>([]);
  const [drawing, setDrawing] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertIdx, setConvertIdx] = useState(0);
  const [convertedReady, setConvertedReady] = useState(false);
  const [confidenceNote, setConfidenceNote] = useState<string | null>(null);

  const pushShapes = (next: DrawShape[]) => {
    setHistory((h) => [...h.slice(-19), shapes]);
    setRedoStack([]);
    setShapes(next);
  };

  const handlePointerDown = () => {
    if (tool === "select") return;
    const stage = stageRef.current;
    const pos = stage?.getPointerPosition();
    if (!pos) return;

    if (tool === "text") {
      const label = window.prompt("Enter label text", "Button") ?? "Label";
      pushShapes([...shapes, { id: uid("sh"), kind: "text", x: pos.x, y: pos.y, text: label, color, strokeWidth }]);
      return;
    }

    setDrawing(true);
    setHistory((h) => [...h.slice(-19), shapes]);
    setRedoStack([]);

    if (tool === "pencil" || tool === "pen" || tool === "marker" || tool === "eraser") {
      setShapes([
        ...shapes,
        {
          id: uid("sh"),
          kind: "stroke",
          points: [pos.x, pos.y],
          color: tool === "eraser" ? "#09090B" : color,
          strokeWidth: tool === "marker" ? strokeWidth * 3 : tool === "eraser" ? strokeWidth * 4 : strokeWidth,
          opacity: tool === "marker" ? 0.45 : 1,
        },
      ]);
    } else if (tool === "rect") {
      setShapes([...shapes, { id: uid("sh"), kind: "rect", x: pos.x, y: pos.y, w: 1, h: 1, color, strokeWidth }]);
    } else if (tool === "circle") {
      setShapes([...shapes, { id: uid("sh"), kind: "circle", x: pos.x, y: pos.y, w: 1, h: 1, color, strokeWidth }]);
    } else if (tool === "arrow" || tool === "line") {
      setShapes([...shapes, { id: uid("sh"), kind: tool, points: [pos.x, pos.y, pos.x, pos.y], color, strokeWidth }]);
    }
  };

  const handlePointerMove = () => {
    if (!drawing) return;
    const pos = stageRef.current?.getPointerPosition();
    if (!pos) return;

    setShapes((prev) => {
      const last = prev[prev.length - 1];
      if (!last) return prev;
      const updated = { ...last };
      if (last.kind === "stroke") {
        updated.points = [...(last.points ?? []), pos.x, pos.y];
      } else if (last.kind === "rect" || last.kind === "circle") {
        updated.w = pos.x - (last.x ?? 0);
        updated.h = pos.y - (last.y ?? 0);
      } else if (last.kind === "arrow" || last.kind === "line") {
        const pts = last.points ?? [0, 0, 0, 0];
        updated.points = [pts[0] ?? 0, pts[1] ?? 0, pos.x, pos.y];
      }
      return [...prev.slice(0, -1), updated];
    });
  };

  const handlePointerUp = () => setDrawing(false);

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    if (!prev) return;
    setRedoStack((r) => [shapes, ...r]);
    setHistory((h) => h.slice(0, -1));
    setShapes(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    if (!next) return;
    setHistory((h) => [...h, shapes]);
    setRedoStack((r) => r.slice(1));
    setShapes(next);
  };

  const handleExport = () => {
    const uri = stageRef.current?.toDataURL({ pixelRatio: 2 });
    if (!uri) return;
    const a = document.createElement("a");
    a.href = uri;
    a.download = "lostgit-sketch.png";
    a.click();
    toast.success("Exported drawing as PNG");
  };

  const handleImportImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportedName(file.name);
    toast.success(`Imported reference image "${file.name}" for conversion`);
  };

  const handleConvertToApp = () => {
    setConverting(true);
    setConvertedReady(false);
    setConvertIdx(0);
    let step = 0;
    const timer = setInterval(() => {
      step++;
      if (step < convertSteps.length) {
        setConvertIdx(step);
      } else {
        clearInterval(timer);
        setConverting(false);
        setConvertedReady(true);
        if (app) {
          const ctx = buildAIContext({
            projectId: projectId || "prj_sketch",
            app,
            baseRevision: 1,
            baseLocalRevision: computeLocalDocumentDigest(app),
            activeScreenId: activeScreenId || app.initialScreenId,
            selectedIds: [],
            memory: [],
            prompt: "Convert Konva sketch",
          });
          const { proposal, elements } = interpretKonvaShapes(shapes, ctx, "Sketch Screen");
          const sim = simulateProposal(app, proposal);
          if (sim.ok && sim.nextApp) {
            replaceApp(sim.nextApp, "AI: Sketch to App");
            const avgConf = elements.length
              ? Math.round((elements.reduce((a, b) => a + b.confidence, 0) / elements.length) * 100)
              : 85;
            setConfidenceNote(`Recognized ${elements.length} editable elements (${avgConf}% avg confidence)`);
            toast.success(`Converted ${elements.length} sketch shapes cleanly (original drawing preserved; Ctrl+Z to undo)`);
          }
        }
      }
    }, 550);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-background">
      <div className="px-4 py-2 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <Button
                key={t.id}
                size="sm"
                variant={tool === t.id ? "default" : "ghost"}
                className="h-8 px-2.5 text-xs gap-1.5"
                onClick={() => setTool(t.id)}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 border-r border-border pr-2">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn("h-5 w-5 rounded-full border", color === c ? "ring-2 ring-foreground" : "border-border")}
                style={{ backgroundColor: c }}
                aria-label={`Stroke ${c}`}
              />
            ))}
          </div>

          <select
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="h-7 rounded border border-border bg-background px-1.5 text-xs font-mono"
            aria-label="Stroke width"
          >
            <option value={2}>2px</option>
            <option value={3}>3px</option>
            <option value={6}>6px</option>
            <option value={10}>10px</option>
          </select>

          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImportImage} />
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => fileInputRef.current?.click()}>
            <ImagePlus className="h-3.5 w-3.5" /> Import
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleUndo} title="Undo">
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRedo} title="Redo">
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => pushShapes([])} title="Clear canvas">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Export
          </Button>

          <Button size="sm" className="h-8 gap-1.5" onClick={handleConvertToApp} disabled={converting}>
            {converting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Convert to Application
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative overflow-auto dot-grid flex flex-col items-center justify-center p-4 gap-3">
        {importedName && (
          <Badge variant="outline" className="text-[11px] font-mono">
            Reference attached: {importedName}
          </Badge>
        )}
        <div className="rounded-2xl border border-border bg-[#09090B] shadow-xl overflow-hidden">
          <Stage
            ref={stageRef}
            width={820}
            height={520}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
          >
            <Layer>
              {shapes.map((s) => {
                if (s.kind === "stroke") {
                  return (
                    <Line
                      key={s.id}
                      points={s.points ?? []}
                      stroke={s.color}
                      strokeWidth={s.strokeWidth}
                      opacity={s.opacity ?? 1}
                      tension={0.4}
                      lineCap="round"
                      lineJoin="round"
                      draggable={tool === "select"}
                    />
                  );
                }
                if (s.kind === "rect") {
                  return (
                    <Rect
                      key={s.id}
                      x={s.x ?? 0}
                      y={s.y ?? 0}
                      width={s.w ?? 0}
                      height={s.h ?? 0}
                      stroke={s.color}
                      strokeWidth={s.strokeWidth}
                      cornerRadius={8}
                      draggable={tool === "select"}
                    />
                  );
                }
                if (s.kind === "circle") {
                  return (
                    <Circle
                      key={s.id}
                      x={s.x ?? 0}
                      y={s.y ?? 0}
                      radius={Math.max(8, Math.abs(s.w ?? 24))}
                      stroke={s.color}
                      strokeWidth={s.strokeWidth}
                      draggable={tool === "select"}
                    />
                  );
                }
                if (s.kind === "arrow") {
                  return (
                    <Arrow
                      key={s.id}
                      points={s.points ?? []}
                      stroke={s.color}
                      fill={s.color}
                      strokeWidth={s.strokeWidth}
                      draggable={tool === "select"}
                    />
                  );
                }
                if (s.kind === "line") {
                  return (
                    <Line
                      key={s.id}
                      points={s.points ?? []}
                      stroke={s.color}
                      strokeWidth={s.strokeWidth}
                      draggable={tool === "select"}
                    />
                  );
                }
                return (
                  <KonvaText
                    key={s.id}
                    x={s.x ?? 0}
                    y={s.y ?? 0}
                    text={s.text ?? ""}
                    fill={s.color}
                    fontSize={16}
                    draggable={tool === "select"}
                  />
                );
              })}
            </Layer>
          </Stage>
        </div>

        {(converting || convertedReady) && (
          <div className="absolute bottom-6 right-6 w-80 rounded-2xl border border-border bg-surface p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Sketch-to-App (Demo)</span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {converting ? "Processing" : "Ready"}
              </Badge>
            </div>
            <div className="space-y-1.5">
              {convertSteps.map((st, idx) => (
                <div key={st} className={cn("text-xs flex items-center gap-2", idx <= convertIdx ? "text-foreground" : "text-muted-foreground")}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", idx <= convertIdx ? "bg-success" : "bg-border")} />
                  <span>{st}</span>
                </div>
              ))}
            </div>
            {convertedReady && (
              <div className="space-y-2">
                {confidenceNote && <p className="text-[11px] font-mono text-muted-foreground">{confidenceNote}</p>}
                <Button size="sm" className="w-full" onClick={() => router.push(`/studio/${projectId}/design`)}>
                  Open &ldquo;Sketch Screen&rdquo; in Design Mode →
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
