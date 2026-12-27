import { create } from "zustand";
import { classifyIntent, routeModel } from "@/features/ai/agents/intentAndRouter";
import { buildDeterministicProposal, generateApplicationPlan } from "@/features/ai/agents/plannerAndGenerator";
import { runApplicationReview } from "@/features/ai/agents/reviewAgent";
import { buildScreenshotReconstructionProposal } from "@/features/ai/agents/sketchAndVision";
import { buildAIContext, computeLocalDocumentDigest } from "@/features/ai/engine/contextSerializer";
import { MODEL_REGISTRY } from "@/features/ai/providers/registry";
import type {
  AIContextPayload,
  AIProjectMemoryItem,
  AIProposal,
  AIProviderId,
  AIReviewFinding,
  AIStreamEvent,
  AIUsageRecord,
  ApplicationPlan,
  ModelRoutingMode,
} from "@/features/ai/types";
import type { AppSchema } from "@/types";
import { uid } from "@/utils/misc";

export interface RichMessageVersion {
  id: string;
  content: string;
  editedAt: string;
}

export interface RichAIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments: string[];
  proposal?: AIProposal | null;
  plan?: ApplicationPlan | null;
  versions?: RichMessageVersion[];
  activeVersionIndex?: number;
  targetSnapshot?: { activeScreenId: string; selectedIds: string[] };
  editedFromMessageId?: string;
  error?: string;
  createdAt: string;
}

export interface RichAIConversation {
  id: string;
  projectId: string;
  title: string;
  archived: boolean;
  messages: RichAIMessage[];
  updatedAt: string;
}

interface AIState {
  conversations: RichAIConversation[];
  activeId: string;
  providerId: AIProviderId;
  modelId: string;
  routingMode: ModelRoutingMode;
  generating: boolean;
  events: AIStreamEvent[];
  memory: AIProjectMemoryItem[];
  usageRecords: AIUsageRecord[];
  reviewFindings: AIReviewFinding[];
  abortController: AbortController | null;
  draftByProject: Record<string, string>;

  setProvider: (id: AIProviderId) => void;
  setModel: (modelId: string) => void;
  setRoutingMode: (mode: ModelRoutingMode) => void;
  setActiveId: (id: string) => void;
  setDraftPrompt: (projectId: string, draft: string) => void;
  deleteMessage: (messageId: string) => void;
  setMessageVersionIndex: (messageId: string, index: number) => void;
  newConversation: (projectId?: string) => void;
  renameConversation: (id: string, title: string) => void;
  archiveConversation: (id: string) => void;
  deleteConversation: (id: string) => void;
  addMemory: (projectId: string, memoryType: AIProjectMemoryItem["memoryType"], content: string) => void;
  removeMemory: (id: string) => void;
  clearMemory: (projectId: string) => void;
  stopGenerating: () => void;
  updateProposalStatus: (messageId: string, status: AIProposal["status"]) => void;
  updatePlanInMessage: (messageId: string, plan: ApplicationPlan) => void;
  runReview: (projectId: string, app: AppSchema, baseRevision?: number) => AIReviewFinding[];
  generateFromScreenshot: (params: {
    projectId: string;
    app: AppSchema;
    activeScreenId: string;
    filename: string;
    baseRevision?: number;
  }) => void;
  sendPrompt: (params: {
    prompt: string;
    projectId: string;
    app: AppSchema;
    activeScreenId: string;
    selectedIds: string[];
    baseRevision?: number;
    attachments?: string[];
    approvedPlan?: ApplicationPlan;
  }) => Promise<void>;
  editAndResubmitPrompt: (params: {
    messageId: string;
    nextPrompt: string;
    projectId: string;
    app: AppSchema;
    activeScreenId: string;
    selectedIds: string[];
    baseRevision?: number;
  }) => Promise<{ ok: boolean; missingTargetWarning?: string }>;
  regenerateResponse: (params: {
    prompt: string;
    projectId: string;
    app: AppSchema;
    activeScreenId: string;
    selectedIds: string[];
    editedFromMessageId?: string;
  }) => Promise<void>;
}

const seedConv: RichAIConversation = {
  id: "conv_default",
  projectId: "prj_atelier",
  title: "LostGit AI Assistant",
  archived: false,
  updatedAt: "2026-12-26T00:00:00Z",
  messages: [],
};

export const useAIStore = create<AIState>((set, get) => ({
  conversations: [seedConv],
  activeId: seedConv.id,
  providerId: "test-fixture",
  modelId: "lostgit-fixture-v1",
  routingMode: "auto",
  generating: false,
  events: [],
  memory: [],
  usageRecords: [],
  reviewFindings: [],
  abortController: null,
  draftByProject: {},

  setDraftPrompt: (projectId, draft) =>
    set((s) => ({ draftByProject: { ...s.draftByProject, [projectId]: draft } })),

  deleteMessage: (messageId) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === s.activeId ? { ...c, messages: c.messages.filter((m) => m.id !== messageId) } : c,
      ),
    })),

  setMessageVersionIndex: (messageId, index) =>
    set((s) => ({
      conversations: s.conversations.map((c) => {
        if (c.id !== s.activeId) return c;
        return {
          ...c,
          messages: c.messages.map((m) => {
            if (m.id !== messageId || !m.versions?.length) return m;
            const bounded = Math.max(0, Math.min(m.versions.length - 1, index));
            const ver = m.versions[bounded];
            return { ...m, activeVersionIndex: bounded, content: ver?.content ?? m.content };
          }),
        };
      }),
    })),

  setProvider: (providerId) => {
    const first = MODEL_REGISTRY.find((m) => m.providerId === providerId);
    set({ providerId, modelId: first?.modelId ?? "lostgit-fixture-v1" });
  },
  setModel: (modelId) => set({ modelId }),
  setRoutingMode: (routingMode) => set({ routingMode }),
  setActiveId: (activeId) => set({ activeId }),

  newConversation: (projectId = "prj_atelier") => {
    const conv: RichAIConversation = {
      id: uid("conv"),
      projectId,
      title: "New AI Session",
      archived: false,
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    set((s) => ({ conversations: [conv, ...s.conversations], activeId: conv.id }));
  },

  renameConversation: (id, title) =>
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === id ? { ...c, title: title.trim() || c.title } : c)),
    })),

  archiveConversation: (id) =>
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === id ? { ...c, archived: !c.archived } : c)),
    })),

  deleteConversation: (id) =>
    set((s) => {
      const remaining = s.conversations.filter((c) => c.id !== id);
      const nextList = remaining.length > 0 ? remaining : [{ ...seedConv, id: uid("conv") }];
      return {
        conversations: nextList,
        activeId: s.activeId === id ? (nextList[0]?.id ?? seedConv.id) : s.activeId,
      };
    }),

  addMemory: (projectId, memoryType, content) =>
    set((s) => ({
      memory: [
        {
          id: uid("mem"),
          projectId,
          memoryType,
          content: content.trim(),
          approved: true,
          createdAt: new Date().toISOString(),
        },
        ...s.memory,
      ],
    })),

  removeMemory: (id) => set((s) => ({ memory: s.memory.filter((m) => m.id !== id) })),
  clearMemory: (projectId) => set((s) => ({ memory: s.memory.filter((m) => m.projectId !== projectId) })),

  stopGenerating: () => {
    const ctrl = get().abortController;
    ctrl?.abort();
    set((s) => ({
      generating: false,
      abortController: null,
      events: [
        ...s.events,
        { type: "cancelled", label: "Generation stopped by user.", timestamp: new Date().toLocaleTimeString() },
      ],
    }));
  },

  updateProposalStatus: (messageId, status) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === s.activeId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === messageId && m.proposal ? { ...m, proposal: { ...m.proposal, status } } : m,
              ),
            }
          : c,
      ),
    })),

  updatePlanInMessage: (messageId, plan) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === s.activeId
          ? {
              ...c,
              messages: c.messages.map((m) => (m.id === messageId ? { ...m, plan } : m)),
            }
          : c,
      ),
    })),

  runReview: (projectId, app, baseRevision = 1) => {
    const findings = runApplicationReview(projectId, app, baseRevision);
    set({ reviewFindings: findings });
    return findings;
  },

  generateFromScreenshot: ({ projectId, app, activeScreenId, filename, baseRevision = 1 }) => {
    const ctx = buildAIContext({
      projectId,
      app,
      baseRevision,
      baseLocalRevision: computeLocalDocumentDigest(app),
      activeScreenId,
      selectedIds: [],
      memory: get().memory.filter((m) => m.projectId === projectId),
      prompt: `Reconstruct ${filename}`,
    });
    const proposal = buildScreenshotReconstructionProposal({ filename, ctx });
    const userMsg: RichAIMessage = {
      id: uid("msg"),
      role: "user",
      content: `Reconstruct editable UI screen from uploaded screenshot "${filename}".`,
      attachments: [filename],
      createdAt: new Date().toISOString(),
    };
    const assistantMsg: RichAIMessage = {
      id: uid("msg"),
      role: "assistant",
      content: `Analyzed "${filename}" and prepared an editable screen proposal (${proposal.operations.length} validated operations). Original media regions use editable asset placeholders until bound.`,
      attachments: [],
      proposal,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === s.activeId ? { ...c, messages: [...c.messages, userMsg, assistantMsg] } : c,
      ),
    }));
  },

  sendPrompt: async (params) => {
    if (get().generating) return;
    const { activeId, routingMode, providerId, modelId, memory } = get();
    const ctrl = new AbortController();
    const now = () => new Date().toLocaleTimeString();

    const userMsg: RichAIMessage = {
      id: uid("msg"),
      role: "user",
      content: params.prompt,
      attachments: params.attachments ?? [],
      targetSnapshot: {
        activeScreenId: params.activeScreenId,
        selectedIds: [...params.selectedIds],
      },
      createdAt: new Date().toISOString(),
    };

    const ctx: AIContextPayload = buildAIContext({
      projectId: params.projectId,
      app: params.app,
      baseRevision: params.baseRevision ?? 1,
      baseLocalRevision: computeLocalDocumentDigest(params.app),
      activeScreenId: params.activeScreenId,
      selectedIds: params.selectedIds,
      memory: memory.filter((m) => m.projectId === params.projectId),
      prompt: params.prompt,
    });

    set((s) => ({
      generating: true,
      abortController: ctrl,
      events: [
        { type: "request_started", label: "Authenticating & building scoped context...", timestamp: now() },
        { type: "context_prepared", label: `Scoped ${ctx.estimatedTokens} tokens across ${ctx.activeScreenName}`, timestamp: now() },
      ],
      conversations: s.conversations.map((c) =>
        c.id === activeId
          ? {
              ...c,
              title: c.messages.length === 0 ? params.prompt.slice(0, 38) : c.title,
              updatedAt: new Date().toISOString(),
              messages: [...c.messages, userMsg],
            }
          : c,
      ),
    }));

    const intent = classifyIntent(params.prompt, {
      hasSelectedComponent: params.selectedIds.length > 0,
      hasAttachment: Boolean(params.attachments && params.attachments.length > 0),
    });

    // If multi-screen generation and plan not yet approved, present an editable Application Plan card first
    if (intent === "generate_application" && !params.approvedPlan) {
      const plan = generateApplicationPlan(params.prompt, ctx);
      const planMsg: RichAIMessage = {
        id: uid("msg"),
        role: "assistant",
        content: `Prepared application architecture plan for "${plan.appName}". Review or customize screens below, then approve to generate editable components.`,
        attachments: [],
        plan,
        createdAt: new Date().toISOString(),
      };
      set((s) => ({
        generating: false,
        abortController: null,
        events: [
          ...s.events,
          { type: "plan_ready", label: `Plan ready: ${plan.screens.length} screens`, timestamp: now() },
        ],
        conversations: s.conversations.map((c) =>
          c.id === activeId ? { ...c, messages: [...c.messages, planMsg] } : c,
        ),
      }));
      return;
    }

    let finalProposal: AIProposal | null = null;
    let routeNote = "";
    let tokensIn = ctx.estimatedTokens;
    let tokensOut = 180;
    let estCost = 0;

    try {
      const resp = await fetch("/api/ai/generate", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: params.prompt,
          context: ctx,
          mode: routingMode,
          preferredProvider: providerId,
          preferredModel: modelId,
          approvedPlan: params.approvedPlan,
          hasAttachment: Boolean(params.attachments?.length),
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          proposal: AIProposal;
          usage?: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
          routeReason?: string;
        };
        finalProposal = json.proposal;
        routeNote = json.routeReason ?? "";
        tokensIn = json.usage?.inputTokens ?? tokensIn;
        tokensOut = json.usage?.outputTokens ?? tokensOut;
        estCost = json.usage?.estimatedCostUsd ?? 0;
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
    }

    // Fallback when running statically or without server gateway active
    if (!finalProposal) {
      const decision = routeModel({
        intent,
        mode: routingMode,
        availableProviders: ["test-fixture"],
      });
      routeNote = decision.reason;
      finalProposal = buildDeterministicProposal({
        prompt: params.prompt,
        intent,
        ctx,
        providerId: "test-fixture",
        modelId: decision.model.modelId,
        isSimulated: true,
        plan: params.approvedPlan,
      });
      tokensOut = Math.max(120, finalProposal.operations.length * 42);
    }

    if (ctrl.signal.aborted) return;

    const assistantMsg: RichAIMessage = {
      id: uid("msg"),
      role: "assistant",
      content: `${finalProposal.summary} (${finalProposal.operations.length} validated command(s)${routeNote ? ` · ${routeNote}` : ""}).`,
      attachments: [],
      proposal: finalProposal,
      createdAt: new Date().toISOString(),
    };

    const usageRec: AIUsageRecord = {
      id: uid("usage"),
      projectId: params.projectId,
      providerId: finalProposal.providerId,
      modelId: finalProposal.modelId,
      intent: finalProposal.intent,
      usage: { inputTokens: tokensIn, outputTokens: tokensOut, estimatedCostUsd: estCost },
      isSimulated: finalProposal.isSimulated,
      createdAt: new Date().toISOString(),
    };

    set((s) => ({
      generating: false,
      abortController: null,
      usageRecords: [usageRec, ...s.usageRecords].slice(0, 50),
      events: [
        ...s.events,
        { type: "generation_started", label: `Using ${finalProposal.providerId}/${finalProposal.modelId}`, timestamp: now() },
        { type: "validation_completed", label: `Validated ${finalProposal.operations.length} structured operations`, timestamp: now() },
        { type: "proposal_ready", label: finalProposal.title, timestamp: now(), usage: usageRec.usage },
      ],
      conversations: s.conversations.map((c) =>
        c.id === activeId ? { ...c, messages: [...c.messages, assistantMsg] } : c,
      ),
    }));
  },

  regenerateResponse: async (params) => {
    if (get().generating) return;
    const { activeId, routingMode, providerId, modelId, memory } = get();
    const ctrl = new AbortController();
    const now = () => new Date().toLocaleTimeString();

    const ctx: AIContextPayload = buildAIContext({
      projectId: params.projectId,
      app: params.app,
      baseRevision: 1,
      baseLocalRevision: computeLocalDocumentDigest(params.app),
      activeScreenId: params.activeScreenId,
      selectedIds: params.selectedIds,
      memory: memory.filter((m) => m.projectId === params.projectId),
      prompt: params.prompt,
    });

    set((s) => ({
      generating: true,
      abortController: ctrl,
      events: [
        { type: "request_started", label: "Executing updated AI prompt...", timestamp: now() },
        { type: "context_prepared", label: `Scoped ${ctx.estimatedTokens} tokens across ${ctx.activeScreenName}`, timestamp: now() },
      ],
    }));

    const intent = classifyIntent(params.prompt, {
      hasSelectedComponent: params.selectedIds.length > 0,
      hasAttachment: false,
    });

    let finalProposal: AIProposal | null = null;
    let routeNote = "";
    let tokensIn = ctx.estimatedTokens;
    let tokensOut = 180;
    let estCost = 0;

    try {
      const resp = await fetch("/api/ai/generate", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: params.prompt,
          context: ctx,
          mode: routingMode,
          preferredProvider: providerId,
          preferredModel: modelId,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          proposal: AIProposal;
          usage?: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
          routeReason?: string;
        };
        finalProposal = json.proposal;
        routeNote = json.routeReason ?? "";
        tokensIn = json.usage?.inputTokens ?? tokensIn;
        tokensOut = json.usage?.outputTokens ?? tokensOut;
        estCost = json.usage?.estimatedCostUsd ?? 0;
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
    }

    if (!finalProposal) {
      const decision = routeModel({
        intent,
        mode: routingMode,
        availableProviders: ["test-fixture"],
      });
      routeNote = decision.reason;
      finalProposal = buildDeterministicProposal({
        prompt: params.prompt,
        intent,
        ctx,
        providerId: "test-fixture",
        modelId: decision.model.modelId,
        isSimulated: true,
      });
      tokensOut = Math.max(120, finalProposal.operations.length * 42);
    }

    if (ctrl.signal.aborted) return;

    const assistantMsg: RichAIMessage = {
      id: uid("msg"),
      role: "assistant",
      content: `${finalProposal.summary} (${finalProposal.operations.length} validated command(s)${routeNote ? ` · ${routeNote}` : ""}).`,
      attachments: [],
      proposal: finalProposal,
      editedFromMessageId: params.editedFromMessageId,
      createdAt: new Date().toISOString(),
    };

    const usageRec: AIUsageRecord = {
      id: uid("usage"),
      projectId: params.projectId,
      providerId: finalProposal.providerId,
      modelId: finalProposal.modelId,
      intent: finalProposal.intent,
      usage: { inputTokens: tokensIn, outputTokens: tokensOut, estimatedCostUsd: estCost },
      isSimulated: finalProposal.isSimulated,
      createdAt: new Date().toISOString(),
    };

    set((s) => ({
      generating: false,
      abortController: null,
      usageRecords: [usageRec, ...s.usageRecords].slice(0, 50),
      events: [
        ...s.events,
        { type: "proposal_ready", label: finalProposal.title, timestamp: now(), usage: usageRec.usage },
      ],
      conversations: s.conversations.map((c) =>
        c.id === activeId ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, assistantMsg] } : c,
      ),
    }));
  },

  editAndResubmitPrompt: async ({ messageId, nextPrompt, projectId, app, activeScreenId, selectedIds }) => {
    const trimmed = nextPrompt.trim();
    if (!trimmed || get().generating) return { ok: false };

    const activeConv = get().conversations.find((c) => c.id === get().activeId);
    const original = activeConv?.messages.find((m) => m.id === messageId);
    if (!original) return { ok: false };

    const nowIso = new Date().toISOString();
    const prevVersions =
      original.versions && original.versions.length > 0
        ? original.versions
        : [{ id: uid("ver"), content: original.content, editedAt: original.createdAt }];
    const nextVersions = [...prevVersions, { id: uid("ver"), content: trimmed, editedAt: nowIso }];

    // Validate preserved target component & screen context against current project state
    const targetScrId = original.targetSnapshot?.activeScreenId ?? activeScreenId;
    const screenExists = app.screens.some((s) => s.id === targetScrId);
    const resolvedScreenId = screenExists ? targetScrId : activeScreenId;
    const targetScreen = app.screens.find((s) => s.id === resolvedScreenId);
    const origTargets = original.targetSnapshot?.selectedIds ?? selectedIds;
    const validTargetIds = origTargets.filter((id) => Boolean(targetScreen?.components.some((c) => c.id === id)));
    const hadMissingTarget = origTargets.length > 0 && validTargetIds.length === 0;
    const effectiveSelectedIds = validTargetIds.length > 0 ? validTargetIds : selectedIds;

    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === s.activeId
          ? {
              ...c,
              updatedAt: nowIso,
              messages: c.messages.map((m) =>
                m.id === messageId
                  ? {
                      ...m,
                      content: trimmed,
                      versions: nextVersions,
                      activeVersionIndex: nextVersions.length - 1,
                    }
                  : m,
              ),
            }
          : c,
      ),
    }));

    await get().regenerateResponse({
      prompt: trimmed,
      projectId,
      app,
      activeScreenId: resolvedScreenId,
      selectedIds: effectiveSelectedIds,
      editedFromMessageId: messageId,
    });

    return {
      ok: true,
      missingTargetWarning: hadMissingTarget
        ? "Original target component was removed; generated proposal using current selection."
        : undefined,
    };
  },
}));
