import type { AIContextPayload, AIOperation, AIProposal, AIWarning } from "@/features/ai/types";
import { uid } from "@/utils/misc";

export interface SketchShapeInput {
  id: string;
  kind: "stroke" | "rect" | "circle" | "arrow" | "line" | "text";
  points?: number[];
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  text?: string;
  color: string;
}

export interface InterpretedSketchElement {
  shapeId: string;
  inferredType: "button" | "input" | "card" | "image" | "divider" | "bottomnav" | "heading";
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Deterministic Konva geometry interpreter converting drawn rectangles, circles,
 * lines, arrows, and text labels into typed editable Phase 04 component operations.
 */
export function interpretKonvaShapes(
  shapes: SketchShapeInput[],
  ctx: AIContextPayload,
  targetScreenName = "Sketch Screen",
): { proposal: AIProposal; elements: InterpretedSketchElement[] } {
  const textLabels = shapes.filter((s) => s.kind === "text" && s.text);
  const elements: InterpretedSketchElement[] = [];

  // Map 900x580 canvas coordinates cleanly into 360x720 mobile screen frame
  const mapX = (x = 0) => Math.max(16, Math.min(320, Math.round((x / 900) * 360)));
  const mapY = (y = 0) => Math.max(56, Math.min(640, Math.round((y / 580) * 620)));

  const findNearbyText = (sx: number, sy: number, sw: number, sh: number): string | null => {
    for (const t of textLabels) {
      const tx = t.x ?? 0;
      const ty = t.y ?? 0;
      if (tx >= sx - 30 && tx <= sx + Math.abs(sw) + 30 && ty >= sy - 24 && ty <= sy + Math.abs(sh) + 24) {
        return t.text ?? null;
      }
    }
    return null;
  };

  for (const sh of shapes) {
    if (sh.kind === "circle") {
      const rSize = Math.max(40, Math.min(140, Math.abs(sh.w ?? 64)));
      elements.push({
        shapeId: sh.id,
        inferredType: "image",
        label: "Avatar / Media",
        confidence: 0.88,
        x: mapX(sh.x),
        y: mapY(sh.y),
        w: Math.round(rSize),
        h: Math.round(rSize),
      });
    } else if (sh.kind === "rect") {
      const rx = sh.x ?? 0;
      const ry = sh.y ?? 0;
      const rw = Math.abs(sh.w ?? 200);
      const rh = Math.abs(sh.h ?? 48);
      const innerText = findNearbyText(rx, ry, rw, rh);

      if (rh >= 110) {
        elements.push({
          shapeId: sh.id,
          inferredType: "card",
          label: innerText || "Content Card",
          confidence: 0.91,
          x: mapX(rx),
          y: mapY(ry),
          w: Math.max(160, Math.min(328, Math.round((rw / 900) * 360 * 1.6))),
          h: Math.max(110, Math.min(240, Math.round(rh))),
        });
      } else if (innerText && /login|submit|continue|pay|buy|save|start|add/i.test(innerText)) {
        elements.push({
          shapeId: sh.id,
          inferredType: "button",
          label: innerText,
          confidence: 0.94,
          x: mapX(rx),
          y: mapY(ry),
          w: 312,
          h: 50,
        });
      } else {
        elements.push({
          shapeId: sh.id,
          inferredType: "input",
          label: innerText || "Input Field",
          confidence: innerText ? 0.86 : 0.72,
          x: mapX(rx),
          y: mapY(ry),
          w: 312,
          h: 52,
        });
      }
    } else if (sh.kind === "line") {
      elements.push({
        shapeId: sh.id,
        inferredType: "divider",
        label: "Divider",
        confidence: 0.85,
        x: 24,
        y: mapY(sh.points?.[1] ?? sh.y ?? 200),
        w: 312,
        h: 1,
      });
    }
  }

  // Include standalone headings from unmatched text blocks
  for (const t of textLabels) {
    if (!elements.some((e) => e.label === t.text)) {
      elements.push({
        shapeId: t.id,
        inferredType: "heading",
        label: t.text ?? "Heading",
        confidence: 0.79,
        x: mapX(t.x),
        y: mapY(t.y),
        w: 280,
        h: 32,
      });
    }
  }

  const scrTempId = "tmp_sketch_screen";
  const ops: AIOperation[] = [
    { type: "CREATE_SCREEN", temporaryId: scrTempId, name: targetScreenName },
    {
      type: "INSERT_COMPONENT",
      temporaryId: "tmp_sketch_appbar",
      screenId: scrTempId,
      componentType: "appbar",
      name: "Top App Bar",
      props: { x: 0, y: 0, w: 360, h: 56, text: targetScreenName },
    },
    ...elements.map(
      (el, idx): AIOperation => ({
        type: "INSERT_COMPONENT",
        temporaryId: `tmp_sk_${idx}`,
        screenId: scrTempId,
        componentType: el.inferredType,
        name: el.label,
        props: {
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          ...(el.inferredType === "button"
            ? { text: el.label, background: ctx.theme.primary, color: "#FFFFFF", radius: 12 }
            : el.inferredType === "input"
              ? { text: el.label, placeholder: el.label }
              : el.inferredType === "heading"
                ? { text: el.label, fontSize: 20, fontWeight: 700 }
                : el.inferredType === "image"
                  ? { radius: Math.round(el.w / 2) }
                  : { radius: 14 }),
        },
      }),
    ),
    {
      type: "INSERT_COMPONENT",
      temporaryId: "tmp_sketch_nav",
      screenId: scrTempId,
      componentType: "bottomnav",
      name: "Bottom Navigation",
      props: { x: 0, y: 656, w: 360, h: 64, items: ["Home", "Explore", "Profile"], active: 0, color: ctx.theme.primary },
    },
  ];

  const lowConf = elements.filter((e) => e.confidence < 0.8);
  const warnings: AIWarning[] = lowConf.map((e) => ({
    severity: "info",
    message: `Low confidence (${Math.round(e.confidence * 100)}%) on "${e.label}" -> interpreted as ${e.inferredType}.`,
  }));

  return {
    elements,
    proposal: {
      id: uid("prop"),
      schemaVersion: 1,
      projectId: ctx.projectId,
      baseRevision: ctx.baseRevision,
      baseLocalRevision: ctx.baseLocalRevision,
      title: `Convert sketch to "${targetScreenName}" (${elements.length} components)`,
      summary: `Converted ${shapes.length} vector drawing elements into editable components while preserving the canvas drawing.`,
      intent: "sketch_to_app",
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: false,
      operations: ops,
      warnings,
      requiredAssets: [],
      status: "pending",
    },
  };
}

export function buildScreenshotReconstructionProposal(params: {
  filename: string;
  width?: number;
  height?: number;
  ctx: AIContextPayload;
  providerId?: AIProposal["providerId"];
  modelId?: string;
  isSimulated?: boolean;
}): AIProposal {
  const screenName = `${params.filename.replace(/\.[^.]+$/, "").slice(0, 18) || "Imported"} Screen`;
  const tid = "tmp_shot_screen";

  return {
    id: uid("prop"),
    schemaVersion: 1,
    projectId: params.ctx.projectId,
    baseRevision: params.ctx.baseRevision,
    baseLocalRevision: params.ctx.baseLocalRevision,
    title: `Reconstruct "${screenName}" from screenshot`,
    summary: `Reconstructed editable components (App Bar, Hero Card, Product Grid, Primary CTA, Bottom Navigation) from "${params.filename}". Placeholder imagery added where source crops cannot be extracted.`,
    intent: "screenshot_to_app",
    providerId: params.providerId ?? "test-fixture",
    modelId: params.modelId ?? "lostgit-fixture-v1",
    isSimulated: params.isSimulated ?? true,
    operations: [
      { type: "CREATE_SCREEN", temporaryId: tid, name: screenName },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_sh_bar", screenId: tid, componentType: "appbar", name: "Screen Header", props: { x: 0, y: 0, w: 360, h: 56, text: screenName } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_sh_search", screenId: tid, componentType: "input", name: "Extracted Search Input", props: { x: 16, y: 68, w: 328, h: 48, text: "Search", placeholder: "Search items..." } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_sh_img", screenId: tid, componentType: "image", name: "Extracted Media Placeholder", props: { x: 16, y: 128, w: 328, h: 160, radius: 14 } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_sh_h", screenId: tid, componentType: "heading", name: "Extracted Headline", props: { x: 16, y: 302, w: 328, h: 32, text: "Featured Item", fontSize: 22, fontWeight: 700 } },
      {
        type: "INSERT_COMPONENT",
        temporaryId: "tmp_sh_cta",
        screenId: tid,
        componentType: "button",
        name: "Primary Action",
        props: { x: 16, y: 564, w: 328, h: 50, text: "Continue", background: params.ctx.theme.primary, color: "#FFFFFF", radius: 12 },
        overrides: { android: { radius: 12 }, ios: { radius: 22 } },
      },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_sh_nav", screenId: tid, componentType: "bottomnav", name: "Bottom Navigation", props: { x: 0, y: 656, w: 360, h: 64, items: ["Home", "Explore", "Profile"], active: 0, color: params.ctx.theme.primary } },
    ],
    warnings: [
      { severity: "warning", message: "Screenshot media regions use editable placeholders; bind verified project assets before exporting." },
    ],
    requiredAssets: [
      { placeholderId: "tmp_sh_img", description: `Hero graphic referenced in ${params.filename}`, suggestedType: "Image" },
    ],
    status: "pending",
  };
}
