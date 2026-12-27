"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { simulateProposal } from "@/features/ai/engine/proposalApplier";
import { MODEL_REGISTRY } from "@/features/ai/providers/registry";
import type { AIProposal, AIProviderId, ApplicationPlan, ModelRoutingMode } from "@/features/ai/types";
import { cn } from "@/lib/utils";
import { useAIStore } from "@/stores/ai-store";
import { useEditorStore } from "@/stores/editor-store";

const quickSuggestions = [
  "Create a shopping app with dark blue theme, product cards, details, cart & checkout",
  "Set Android button radius to 12 and iOS button radius to 24",
  "Create a cart counter and increment it when Add to Cart is pressed",
  "Make this button green and increase its corner radius",
];

function FormattedMessageContent({ text }: { text: string }) {
  // Lightweight safe renderer supporting fenced code blocks and inline backticks cleanly
  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-[13px] leading-[20px]">
      {segments.map((seg, i) => {
        if (seg.startsWith("```") && seg.endsWith("```")) {
          const codeBody = seg.replace(/^```[^\n]*\n?/, "").replace(/```$/, "");
          return (
            <div key={i} className="relative rounded-lg border border-border bg-background/90 p-2.5 font-mono text-[11px] overflow-x-auto">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(codeBody);
                  toast.success("Code copied");
                }}
                className="absolute top-1.5 right-1.5 p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground"
                title="Copy code"
              >
                <Copy className="h-3 w-3" />
              </button>
              <pre className="pr-6 whitespace-pre-wrap">{codeBody}</pre>
            </div>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap break-words">
            {seg.split(/(`[^`]+`)/g).map((part, j) =>
              part.startsWith("`") && part.endsWith("`") ? (
                <code key={j} className="px-1 py-0.5 rounded bg-background border border-border font-mono text-[11px]">
                  {part.slice(1, -1)}
                </code>
              ) : (
                <span key={j}>{part}</span>
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}

export function AIAssistantPanel({
  onClose,
  expanded = false,
  onToggleExpand,
}: {
  onClose?: () => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
}) {
  const {
    conversations,
    activeId,
    providerId,
    modelId,
    routingMode,
    generating,
    events,
    memory,
    usageRecords,
    reviewFindings,
    draftByProject,
    setProvider,
    setModel,
    setRoutingMode,
    setActiveId,
    setDraftPrompt,
    newConversation,
    archiveConversation,
    deleteConversation,
    deleteMessage,
    setMessageVersionIndex,
    addMemory,
    removeMemory,
    stopGenerating,
    updateProposalStatus,
    updatePlanInMessage,
    runReview,
    generateFromScreenshot,
    sendPrompt,
    editAndResubmitPrompt,
    regenerateResponse,
  } = useAIStore();

  const projectId = useEditorStore((s) => s.projectId);
  const app = useEditorStore((s) => s.app);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const replaceApp = useEditorStore((s) => s.replaceApp);
  const selectComponent = useEditorStore((s) => s.selectComponent);

  const pid = projectId ?? "prj_atelier";
  const input = draftByProject[pid] ?? "";
  const setInput = (val: string) => setDraftPrompt(pid, val);

  const [attachments, setAttachments] = useState<string[]>([]);
  const [tab, setTab] = useState<"chat" | "changes" | "memory">("chat");
  const [newMemoryText, setNewMemoryText] = useState("");
  const [selectedOpsByProp, setSelectedOpsByProp] = useState<Record<string, number[]>>({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const screenshotRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConv = conversations.find((c) => c.id === activeId) ?? conversations[0];
  const screen = app?.screens.find((s) => s.id === activeScreenId) ?? app?.screens[0];
  const selected = screen?.components.find((c) => c.id === selectedIds[0]);
  const projectMemory = memory.filter((m) => m.projectId === pid);

  const modelsForProvider = useMemo(
    () => MODEL_REGISTRY.filter((m) => m.providerId === providerId),
    [providerId],
  );

  const totalTokens = usageRecords.reduce((acc, r) => acc + r.usage.inputTokens + r.usage.outputTokens, 0);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [activeConv?.messages.length, generating]);

  const handleSend = (overridePrompt?: string, approvedPlan?: ApplicationPlan) => {
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt || !app || generating) return;
    setTab("chat");
    void sendPrompt({
      prompt,
      projectId: pid,
      app,
      activeScreenId: screen?.id ?? app.initialScreenId,
      selectedIds,
      attachments,
      approvedPlan,
    });
    if (!overridePrompt) {
      setInput("");
      setAttachments([]);
    }
  };

  const handleSaveEditedPrompt = async (messageId: string) => {
    const nextPrompt = editingMsgText.trim();
    if (!nextPrompt || !app || generating) return;
    setEditingMsgId(null);
    const res = await editAndResubmitPrompt({
      messageId,
      nextPrompt,
      projectId: pid,
      app,
      activeScreenId: screen?.id ?? app.initialScreenId,
      selectedIds,
    });
    if (res.missingTargetWarning) {
      toast.info(res.missingTargetWarning);
    }
  };

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !app) return;
    generateFromScreenshot({
      projectId: pid,
      app,
      activeScreenId: screen?.id ?? app.initialScreenId,
      filename: file.name,
    });
    toast.success(`Analyzed screenshot "${file.name}" into editable components`);
  };

  const getCheckedOps = (prop: AIProposal): number[] => {
    return selectedOpsByProp[prop.id] ?? prop.operations.map((_, i) => i);
  };

  const toggleOp = (prop: AIProposal, idx: number) => {
    const current = new Set(getCheckedOps(prop));
    if (current.has(idx)) current.delete(idx);
    else current.add(idx);
    setSelectedOpsByProp((s) => ({ ...s, [prop.id]: Array.from(current).sort((a, b) => a - b) }));
  };

  const handleAcceptProposal = (messageId: string, prop: AIProposal) => {
    if (!app) return;
    const indices = getCheckedOps(prop);
    const sim = simulateProposal(app, prop, indices);
    if (!sim.ok || !sim.nextApp) {
      toast.error(sim.error ?? "Proposal validation failed.");
      return;
    }
    if (sim.diff?.isStale) {
      const proceed = window.confirm(
        "The project was edited manually after this proposal was generated. Re-apply against latest edits anyway?",
      );
      if (!proceed) return;
    }
    replaceApp(sim.nextApp, `AI: ${prop.title}`);
    const partial = indices.length < prop.operations.length;
    updateProposalStatus(messageId, partial ? "partially_accepted" : "accepted");
    toast.success(`Applied "${prop.title}" (Ctrl+Z to undo)`);
  };

  return (
    <div className="flex flex-col h-full bg-surface border-l border-border">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <span className="text-xs font-semibold truncate">LostGit AI</span>
          <Badge variant="outline" className="text-[10px] font-mono">
            {providerId === "test-fixture" ? "Test Mode" : providerId}
          </Badge>
        </div>
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => newConversation(pid)} title="New conversation">
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Conversation history" aria-label="Conversation history">
                <History className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 text-xs">
              {conversations.filter((c) => !c.archived).map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => setActiveId(c.id)} className={cn(c.id === activeConv?.id && "font-semibold text-primary")}>
                  <span className="truncate">{c.title}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {activeConv && (
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => archiveConversation(activeConv.id)} title="Archive conversation">
              <Archive className="h-3.5 w-3.5" />
            </Button>
          )}
          {onToggleExpand && (
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onToggleExpand} title={expanded ? "Compact panel" : "Expand panel"}>
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          )}
          {onClose && (
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose} aria-label="Close AI assistant">
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Mode Tabs + Model Routing */}
      <div className="px-3 py-2 border-b border-border bg-subtle space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {(
              [
                { id: "chat" as const, label: "Chat" },
                { id: "changes" as const, label: `Changes (${reviewFindings.length})` },
                { id: "memory" as const, label: `Memory (${projectMemory.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id === "changes" && app) runReview(pid, app);
                }}
                className={cn(
                  "px-2.5 py-1 rounded text-[11px] font-medium transition-colors",
                  tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          {activeConv && (
            <button
              type="button"
              onClick={() => deleteConversation(activeConv.id)}
              className="text-muted-foreground hover:text-destructive p-1"
              title="Clear active session"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1">
          <select
            value={routingMode}
            onChange={(e) => setRoutingMode(e.target.value as ModelRoutingMode)}
            className="h-7 rounded border border-border bg-background px-1.5 text-[10px]"
            aria-label="Routing Mode"
          >
            <option value="auto">Auto Route</option>
            <option value="fast">Fast</option>
            <option value="balanced">Balanced</option>
            <option value="advanced">Advanced</option>
          </select>
          <select
            value={providerId}
            onChange={(e) => setProvider(e.target.value as AIProviderId)}
            className="h-7 rounded border border-border bg-background px-1.5 text-[10px]"
            aria-label="AI Provider"
          >
            <option value="test-fixture">Test Fixture</option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Claude</option>
            <option value="gemini">Gemini</option>
          </select>
          <select
            value={modelId}
            onChange={(e) => setModel(e.target.value)}
            className="h-7 rounded border border-border bg-background px-1.5 text-[10px] font-mono"
            aria-label="AI Model"
          >
            {modelsForProvider.map((m) => (
              <option key={m.modelId} value={m.modelId}>{m.label}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1 text-[10px] font-mono">
          <button
            type="button"
            onClick={() => {
              const mention = `@${screen?.name ?? "Home"} `;
              setInput(input.includes(mention) ? input : `${mention}${input}`);
              composerRef.current?.focus();
            }}
            className="px-1.5 py-0.5 rounded bg-background border border-border text-muted-foreground hover:text-foreground"
            title="Insert screen mention"
          >
            @{screen?.name ?? "Home"}
          </button>
          {selected && (
            <button
              type="button"
              onClick={() => {
                const mention = `@${selected.name} `;
                setInput(input.includes(mention) ? input : `${mention}${input}`);
                composerRef.current?.focus();
              }}
              className="px-1.5 py-0.5 rounded bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
              title="Insert component mention"
            >
              @{selected.name}
            </button>
          )}
          <span className="px-1.5 py-0.5 rounded bg-background border border-border text-muted-foreground ml-auto tabular-nums">
            {totalTokens} tok
          </span>
        </div>
      </div>

      {/* Body */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 120);
        }}
        className="flex-1 overflow-y-auto thin-scroll p-3 space-y-3 relative"
      >
        {tab === "memory" && (
          <div className="space-y-3">
            <div className="text-xs text-muted-foreground">
              Approved project-level design preferences injected automatically into scoped AI prompts.
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newMemoryText.trim()) return;
                addMemory(pid, "design_style", newMemoryText);
                setNewMemoryText("");
              }}
              className="flex gap-1.5"
            >
              <input
                value={newMemoryText}
                onChange={(e) => setNewMemoryText(e.target.value)}
                placeholder="e.g. Use #1D4ED8 blue accent & compact iOS headers"
                className="flex-1 h-8 rounded-md border border-border bg-background px-2 text-xs"
              />
              <Button type="submit" size="sm" className="h-8 text-xs">
                <BookmarkPlus className="h-3.5 w-3.5" />
              </Button>
            </form>
            <div className="space-y-1.5">
              {projectMemory.map((m) => (
                <div key={m.id} className="rounded-lg border border-border bg-card p-2.5 text-xs flex items-center justify-between gap-2">
                  <span>{m.content}</span>
                  <button type="button" onClick={() => removeMemory(m.id)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "changes" && (
          <div className="space-y-2.5">
            <Button
              size="sm"
              variant="outline"
              className="w-full h-8 text-xs gap-1.5"
              onClick={() => app && runReview(pid, app)}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Re-scan App for Accessibility & Layout
            </Button>
            {reviewFindings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No layout, contrast, or navigation issues detected on the current schema.
              </div>
            ) : (
              reviewFindings.map((f) => (
                <div key={f.id} className="rounded-xl border border-border bg-card p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{f.title}</span>
                    <Badge variant={f.severity === "critical" || f.severity === "high" ? "destructive" : "outline"} className="text-[10px] font-mono">
                      {f.severity}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{f.screenName} · {f.description}</p>
                  <div className="flex gap-1.5">
                    {f.componentId && (
                      <Button size="sm" variant="ghost" className="h-6 text-[11px]" onClick={() => selectComponent(f.componentId!)}>
                        Inspect
                      </Button>
                    )}
                    {f.fixProposal && app && (
                      <Button
                        size="sm"
                        className="h-6 text-[11px]"
                        onClick={() => {
                          const sim = simulateProposal(app, f.fixProposal!);
                          if (sim.ok && sim.nextApp) {
                            replaceApp(sim.nextApp, `AI Fix: ${f.title}`);
                            runReview(pid, sim.nextApp);
                            toast.success("Applied suggested accessibility/layout fix");
                          }
                        }}
                      >
                        Apply Fix
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "chat" && (
          <>
            {(activeConv?.messages.length ?? 0) === 0 && (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs text-muted-foreground">
                  Describe an app, select a component to modify, or upload a wireframe screenshot. Every proposal is validated before applying.
                </p>
                {quickSuggestions.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleSend(p)}
                    className="w-full text-left p-2.5 rounded-lg border border-border bg-card hover:bg-hover text-xs transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {activeConv?.messages.map((msg) => {
              const isUser = msg.role === "user";
              const isEditingThis = editingMsgId === msg.id;
              const versionsCount = msg.versions?.length ?? 0;
              const verIdx = msg.activeVersionIndex ?? Math.max(0, versionsCount - 1);

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "group/msg rounded-xl p-3 text-xs space-y-2",
                    isUser ? "bg-elevated border border-border ml-3" : "bg-card border border-border",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <span>{isUser ? "You" : "LostGit AI"}</span>
                      <span className="opacity-60" title={msg.createdAt}>
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      {versionsCount > 1 && (
                        <div className="inline-flex items-center gap-0.5 px-1 rounded bg-background border border-border">
                          <button
                            type="button"
                            disabled={verIdx <= 0}
                            onClick={() => setMessageVersionIndex(msg.id, verIdx - 1)}
                            className="disabled:opacity-30"
                            aria-label="Previous prompt version"
                          >
                            <ChevronLeft className="h-2.5 w-2.5" />
                          </button>
                          <span>{verIdx + 1}/{versionsCount}</span>
                          <button
                            type="button"
                            disabled={verIdx >= versionsCount - 1}
                            onClick={() => setMessageVersionIndex(msg.id, verIdx + 1)}
                            className="disabled:opacity-30"
                            aria-label="Next prompt version"
                          >
                            <ChevronRight className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover/msg:opacity-100 sm:group-focus-within/msg:opacity-100 transition-opacity">
                      {isUser && !isEditingThis && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingMsgText(msg.content);
                              setConfirmDeleteId(null);
                            }}
                            className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground"
                            title="Edit prompt"
                            aria-label="Edit prompt"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={generating || !app}
                            onClick={() =>
                              app &&
                              void regenerateResponse({
                                prompt: msg.content,
                                projectId: pid,
                                app,
                                activeScreenId: screen?.id ?? app.initialScreenId,
                                selectedIds,
                                editedFromMessageId: msg.id,
                              })
                            }
                            className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground disabled:opacity-40"
                            title="Resubmit prompt"
                            aria-label="Resubmit prompt"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                        </>
                      )}

                      {!isUser && (
                        <button
                          type="button"
                          disabled={generating || !app}
                          onClick={() => {
                            const idx = activeConv.messages.findIndex((x) => x.id === msg.id);
                            const prevUser = [...activeConv.messages.slice(0, idx)].reverse().find((x) => x.role === "user");
                            if (prevUser && app) {
                              void regenerateResponse({
                                prompt: prevUser.content,
                                projectId: pid,
                                app,
                                activeScreenId: screen?.id ?? app.initialScreenId,
                                selectedIds,
                                editedFromMessageId: prevUser.id,
                              });
                            }
                          }}
                          className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground disabled:opacity-40"
                          title="Regenerate response"
                          aria-label="Regenerate response"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(msg.content);
                          toast.success("Copied");
                        }}
                        className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-foreground"
                        title="Copy message"
                        aria-label="Copy message"
                      >
                        <Copy className="h-3 w-3" />
                      </button>

                      {confirmDeleteId === msg.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            deleteMessage(msg.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-1.5 py-0.5 rounded bg-destructive text-destructive-foreground text-[9px]"
                        >
                          Confirm?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(msg.id)}
                          className="p-1 rounded hover:bg-hover text-muted-foreground hover:text-destructive"
                          title="Delete message"
                          aria-label="Delete message"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditingThis ? (
                    <div className="space-y-2">
                      <textarea
                        autoFocus
                        rows={3}
                        value={editingMsgText}
                        onChange={(e) => setEditingMsgText(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Escape") {
                            setEditingMsgId(null);
                          } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                            e.preventDefault();
                            void handleSaveEditedPrompt(msg.id);
                          }
                        }}
                        className="w-full rounded-lg border border-primary bg-background px-2.5 py-1.5 text-xs resize-y focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-6 text-[11px]"
                          onClick={() => setEditingMsgId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="h-6 text-[11px]"
                          disabled={!editingMsgText.trim() || generating}
                          onClick={() => void handleSaveEditedPrompt(msg.id)}
                        >
                          Save &amp; Resubmit
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <FormattedMessageContent text={msg.content} />
                  )}

                  {msg.plan && !msg.plan.approved && (
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-2.5 space-y-2">
                      <div className="font-semibold text-[11px]">{msg.plan.appName} — Plan ({msg.plan.screens.length} screens)</div>
                      <div className="space-y-1">
                        {msg.plan.screens.map((s) => (
                          <div key={s.id} className="flex items-center justify-between text-[11px] bg-background/70 px-2 py-1 rounded">
                            <span>{s.name}</span>
                            {msg.plan!.screens.length > 1 && (
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() =>
                                  updatePlanInMessage(msg.id, {
                                    ...msg.plan!,
                                    screens: msg.plan!.screens.filter((x) => x.id !== s.id),
                                  })
                                }
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      <Button
                        size="sm"
                        className="w-full h-7 text-[11px]"
                        onClick={() => {
                          const approved: ApplicationPlan = { ...msg.plan!, approved: true };
                          updatePlanInMessage(msg.id, approved);
                          handleSend(`Generate approved plan for ${approved.appName}`, approved);
                        }}
                      >
                        Approve Plan &amp; Generate App
                      </Button>
                    </div>
                  )}

                  {msg.proposal && app && (() => {
                    const checked = getCheckedOps(msg.proposal);
                    const sim = simulateProposal(app, msg.proposal, checked);
                    return (
                      <div className="rounded-lg border border-border bg-background p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[11px]">{msg.proposal.title}</span>
                          {msg.proposal.isSimulated && (
                            <Badge variant="outline" className="text-[9px] font-mono">Test Provider</Badge>
                          )}
                        </div>

                        {sim.diff?.isStale && msg.proposal.status === "pending" && (
                          <div className="rounded bg-amber-500/10 border border-amber-500/30 px-2 py-1 text-[10px] text-amber-500 flex items-center gap-1.5">
                            <AlertTriangle className="h-3 w-3 shrink-0" /> Manual edits occurred since generation.
                          </div>
                        )}

                        {sim.diff && (
                          <div className="text-[10px] font-mono text-muted-foreground space-y-0.5 bg-subtle p-2 rounded">
                            {sim.diff.addedScreens.length > 0 && <div>+ Screens: {sim.diff.addedScreens.join(", ")}</div>}
                            {sim.diff.addedComponents.length > 0 && <div>+ Components: {sim.diff.addedComponents.slice(0, 5).join(", ")}</div>}
                            {sim.diff.modifiedComponents.length > 0 && <div>~ Modified: {sim.diff.modifiedComponents.join(", ")}</div>}
                            {sim.diff.platformOverrideDeltas.length > 0 && <div>Δ Overrides: {sim.diff.platformOverrideDeltas.join(", ")}</div>}
                          </div>
                        )}

                        {msg.proposal.status === "pending" && (
                          <div className="space-y-1 max-h-28 overflow-y-auto">
                            {msg.proposal.operations.slice(0, 8).map((op, idx) => (
                              <label key={idx} className="flex items-center gap-1.5 text-[10px] font-mono cursor-pointer">
                                <Checkbox checked={checked.includes(idx)} onCheckedChange={() => toggleOp(msg.proposal!, idx)} />
                                <span className="truncate">{op.type}</span>
                              </label>
                            ))}
                            {msg.proposal.operations.length > 8 && (
                              <div className="text-[10px] text-muted-foreground font-mono">
                                + {msg.proposal.operations.length - 8} more validated operations
                              </div>
                            )}
                          </div>
                        )}

                        {msg.proposal.status === "pending" ? (
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              className="h-7 text-[11px] flex-1 gap-1"
                              disabled={checked.length === 0}
                              onClick={() => handleAcceptProposal(msg.id, msg.proposal!)}
                            >
                              <Check className="h-3 w-3" /> Accept ({checked.length})
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] flex-1"
                              onClick={() => updateProposalStatus(msg.id, "rejected")}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <Badge variant={msg.proposal.status === "rejected" ? "outline" : "default"} className="text-[10px] font-mono capitalize">
                            {msg.proposal.status.replace("_", " ")}
                          </Badge>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}

            {generating && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-2.5 space-y-1 text-[10px] font-mono">
                <div className="flex items-center gap-1.5 text-primary font-semibold">
                  <Loader2 className="h-3 w-3 animate-spin" /> Processing...
                </div>
                {events.slice(-4).map((ev, idx) => (
                  <div key={idx} className="text-muted-foreground truncate">• {ev.label}</div>
                ))}
              </div>
            )}
          </>
        )}

        {showScrollBottom && tab === "chat" && (
          <button
            type="button"
            onClick={() => {
              const el = scrollContainerRef.current;
              if (el) el.scrollTop = el.scrollHeight;
            }}
            className="sticky bottom-2 left-1/2 -translate-x-1/2 h-7 px-2.5 rounded-full border border-border bg-surface/95 shadow-lg text-[10px] font-medium inline-flex items-center gap-1 hover:bg-hover"
          >
            <ArrowDown className="h-3 w-3" /> Jump to bottom
          </button>
        )}
      </div>

      {/* Multi-line Prompt Composer */}
      <div className="p-3 border-t border-border bg-subtle space-y-2">
        <input ref={screenshotRef} type="file" accept="image/*" className="hidden" onChange={handleScreenshotUpload} />
        <div className="flex gap-1.5 items-end">
          <textarea
            ref={composerRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              } else if (e.key === "Escape") {
                if (generating) stopGenerating();
                else composerRef.current?.blur();
              }
            }}
            rows={2}
            placeholder="Describe an app, @Screen, or component edit (Shift+Enter newline)..."
            className="flex-1 rounded-lg border border-border bg-background px-2.5 py-2 text-[13px] leading-snug resize-y max-h-36 focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {generating ? (
            <Button type="button" size="icon" variant="destructive" className="h-9 w-9 shrink-0" onClick={stopGenerating} title="Stop generation">
              <Square className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button type="button" size="icon" className="h-9 w-9 shrink-0" disabled={!input.trim()} onClick={() => handleSend()} title="Send prompt">
              <Send className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <button
            type="button"
            onClick={() => screenshotRef.current?.click()}
            className="inline-flex items-center gap-1 hover:text-foreground"
          >
            <ImagePlus className="h-3.5 w-3.5" /> Screenshot-to-App
          </button>
          <span className="font-mono">Enter sends · Esc cancels</span>
        </div>
      </div>
    </div>
  );
}
