"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BookmarkPlus,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Plus,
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
import { simulateProposal } from "@/features/ai/engine/proposalApplier";
import { MODEL_REGISTRY } from "@/features/ai/providers/registry";
import type { AIProposal, AIProviderId, ApplicationPlan, ModelRoutingMode } from "@/features/ai/types";
import { useAIStore } from "@/stores/ai-store";
import { useEditorStore } from "@/stores/editor-store";
import { cn } from "@/lib/utils";

const quickSuggestions = [
  "Create a shopping app with dark blue theme, product cards, details, cart & checkout",
  "Set Android button radius to 12 and iOS button radius to 24",
  "Create a cart counter and increment it when Add to Cart is pressed",
  "Make this button green and increase its corner radius",
];

export function AIAssistantPanel({ onClose }: { onClose?: () => void }) {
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
    setProvider,
    setModel,
    setRoutingMode,
    setActiveId,
    newConversation,
    archiveConversation,
    deleteConversation,
    addMemory,
    removeMemory,
    stopGenerating,
    updateProposalStatus,
    updatePlanInMessage,
    runReview,
    generateFromScreenshot,
    sendPrompt,
  } = useAIStore();

  const { projectId, app, activeScreenId, selectedIds, replaceApp, selectComponent } = useEditorStore();
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [tab, setTab] = useState<"chat" | "memory" | "review">("chat");
  const [newMemoryText, setNewMemoryText] = useState("");
  const [selectedOpsByProp, setSelectedOpsByProp] = useState<Record<string, number[]>>({});
  const screenshotRef = useRef<HTMLInputElement | null>(null);

  const pid = projectId ?? "prj_atelier";
  const activeConv = conversations.find((c) => c.id === activeId) ?? conversations[0];
  const screen = app?.screens.find((s) => s.id === activeScreenId) ?? app?.screens[0];
  const selected = screen?.components.find((c) => c.id === selectedIds[0]);
  const projectMemory = memory.filter((m) => m.projectId === pid);

  const modelsForProvider = useMemo(
    () => MODEL_REGISTRY.filter((m) => m.providerId === providerId),
    [providerId],
  );

  const totalTokens = usageRecords.reduce((acc, r) => acc + r.usage.inputTokens + r.usage.outputTokens, 0);

  const handleSend = (overridePrompt?: string, approvedPlan?: ApplicationPlan) => {
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt || !app) return;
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
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => newConversation(pid)} title="New session">
            <Plus className="h-3.5 w-3.5" />
          </Button>
          {activeConv && (
            <>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => archiveConversation(activeConv.id)} title="Archive conversation">
                <Archive className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteConversation(activeConv.id)} title="Delete conversation">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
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
        <div className="flex gap-1">
          {(["chat", "review", "memory"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                if (t === "review" && app) runReview(pid, app);
              }}
              className={cn(
                "px-2.5 py-1 rounded text-[11px] font-medium capitalize",
                tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "review" ? `Review (${reviewFindings.length})` : t === "memory" ? `Memory (${projectMemory.length})` : "Chat"}
            </button>
          ))}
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
          <span className="px-1.5 py-0.5 rounded bg-background border border-border text-muted-foreground">
            @{screen?.name ?? "Home"}
          </span>
          {selected && (
            <span className="px-1.5 py-0.5 rounded bg-primary/10 border border-primary/30 text-primary">
              @{selected.name}
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded bg-background border border-border text-muted-foreground ml-auto">
            {totalTokens} tok
          </span>
        </div>
      </div>

      {/* Conversation switcher */}
      {tab === "chat" && conversations.filter((c) => !c.archived).length > 1 && (
        <div className="px-3 py-1 border-b border-border flex gap-1 overflow-x-auto">
          {conversations
            .filter((c) => !c.archived)
            .map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] truncate max-w-[130px]",
                  c.id === activeConv?.id ? "bg-hover text-foreground font-medium" : "text-muted-foreground",
                )}
              >
                {c.title}
              </button>
            ))}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-3">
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

        {tab === "review" && (
          <div className="space-y-2.5">
            <Button
              size="sm"
              variant="outline"
              className="w-full h-8 text-xs gap-1.5"
              onClick={() => app && runReview(pid, app)}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Re-scan App for Accessibility & Navigation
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
                    className="w-full text-left p-2 rounded-lg border border-border bg-card hover:bg-hover text-xs transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {activeConv?.messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "rounded-xl p-3 text-xs space-y-2.5",
                  msg.role === "user" ? "bg-elevated border border-border ml-4" : "bg-card border border-border",
                )}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                  <span>{msg.role === "user" ? "You" : "LostGit AI"}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(msg.content);
                      toast.success("Copied");
                    }}
                    aria-label="Copy message"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>

                <p className="leading-relaxed">{msg.content}</p>

                {/* Editable Plan Approval */}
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
                      Approve Plan & Generate App
                    </Button>
                  </div>
                )}

                {/* Proposal Diff Preview & Accept/Reject */}
                {msg.proposal && app && (
                  (() => {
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
                  })()
                )}
              </div>
            ))}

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
      </div>

      {/* Multi-line Prompt Composer */}
      <div className="p-3 border-t border-border bg-subtle space-y-2">
        <input ref={screenshotRef} type="file" accept="image/*" className="hidden" onChange={handleScreenshotUpload} />
        <div className="flex gap-1.5 items-end">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            placeholder="Describe an app, @Screen, or component edit (Shift+Enter newline)..."
            className="flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs resize-none focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {generating ? (
            <Button type="button" size="icon" variant="destructive" className="h-8 w-8 shrink-0" onClick={stopGenerating} title="Stop generation">
              <Square className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button type="button" size="icon" className="h-8 w-8 shrink-0" onClick={() => handleSend()} title="Send prompt">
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
          <span className="font-mono">Structured validated JSON proposals</span>
        </div>
      </div>
    </div>
  );
}
