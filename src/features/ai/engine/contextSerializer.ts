import type { AppSchema } from "@/types";
import type { AIContextPayload, AIProjectMemoryItem } from "@/features/ai/types";

const SECRET_PATTERNS = [
  /sk-[a-zA-Z0-9_-]{10,}/g,
  /sb_secret_[a-zA-Z0-9_-]{8,}/g,
  /AIza[0-9A-Za-z_-]{16,}/g,
  /eyJ[a-zA-Z0-9_-]{12,}\.[a-zA-Z0-9_-]{12,}/g,
];

export function redactSensitiveText(input: string): string {
  let clean = input;
  for (const pat of SECRET_PATTERNS) {
    clean = clean.replace(pat, "[REDACTED_SECRET]");
  }
  return clean;
}

export function extractMentions(prompt: string): string[] {
  const matches = prompt.match(/@[A-Za-z0-9_-]+/g) ?? [];
  return Array.from(new Set(matches));
}

export function buildAIContext(params: {
  projectId: string;
  app: AppSchema;
  baseRevision: number;
  baseLocalRevision: string;
  activeScreenId: string;
  selectedIds: string[];
  memory: AIProjectMemoryItem[];
  prompt: string;
}): AIContextPayload {
  const activeScreen =
    params.app.screens.find((s) => s.id === params.activeScreenId) ?? params.app.screens[0];

  const selectedComponents = (activeScreen?.components ?? [])
    .filter((c) => params.selectedIds.includes(c.id))
    .map((c) => ({
      id: c.id,
      name: redactSensitiveText(c.name),
      type: c.type,
      props: {
        ...c.props,
        ...(c.props.text ? { text: redactSensitiveText(c.props.text) } : {}),
        ...(c.props.src && c.props.src.startsWith("data:") ? { src: "[INLINE_MEDIA]" } : {}),
      },
      overrides: c.overrides,
    }));

  const payload: AIContextPayload = {
    projectId: params.projectId,
    projectName: redactSensitiveText(params.app.name),
    baseRevision: params.baseRevision,
    baseLocalRevision: params.baseLocalRevision,
    theme: params.app.theme,
    activeScreenId: activeScreen?.id ?? "",
    activeScreenName: activeScreen?.name ?? "Home",
    screensSummary: params.app.screens.map((s) => ({
      id: s.id,
      name: s.name,
      componentCount: s.components.length,
    })),
    selectedComponents,
    activeScreenComponents: (activeScreen?.components ?? []).slice(0, 45).map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      parentId: c.parentId,
    })),
    variables: params.app.variables,
    memory: params.memory.filter((m) => m.approved).slice(0, 12),
    mentions: extractMentions(params.prompt),
    estimatedTokens: 0,
  };

  payload.estimatedTokens = Math.ceil(JSON.stringify(payload).length / 4);
  return payload;
}

export function computeLocalDocumentDigest(app: AppSchema): string {
  const key = JSON.stringify({
    name: app.name,
    theme: app.theme,
    initial: app.initialScreenId,
    screens: app.screens.map((s) => ({
      id: s.id,
      name: s.name,
      count: s.components.length,
      cmpHash: s.components.map((c) => `${c.id}:${c.props.x},${c.props.y},${c.props.w},${c.props.h}:${c.props.text ?? ""}`).join("|"),
    })),
    vars: app.variables.length,
  });
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `loc_${(hash >>> 0).toString(16)}`;
}
