import { MODEL_REGISTRY } from "@/features/ai/providers/registry";
import type { AIIntent, AIProviderId, ModelCapabilities, ModelRoutingMode } from "@/features/ai/types";

export function classifyIntent(
  prompt: string,
  opts: { hasSelectedComponent?: boolean; hasAttachment?: boolean; isSketch?: boolean } = {},
): AIIntent {
  if (opts.isSketch) return "sketch_to_app";
  if (opts.hasAttachment) return "screenshot_to_app";

  const p = prompt.toLowerCase();
  if (p.includes("accessibility") || p.includes("review") || p.includes("audit") || p.includes("contrast") || p.includes("check my")) {
    return "review_and_accessibility";
  }
  if (p.includes("android") && p.includes("ios") && (p.includes("radius") || p.includes("override") || p.includes("material") || p.includes("button"))) {
    return "platform_customization";
  }
  if (p.includes("cart") && (p.includes("increment") || p.includes("variable") || p.includes("counter") || p.includes("when") || p.includes("click"))) {
    return "logic_and_variables";
  }
  if (p.includes("create a") || p.includes("build a") || p.includes("generate a") || p.includes("shopping app") || p.includes("e-commerce") || p.includes("food delivery")) {
    if (p.includes("screen") && !p.includes("screens") && !p.includes("app")) {
      return "generate_screen";
    }
    return "generate_application";
  }
  if (p.includes("new screen") || p.includes("add a screen") || p.includes("profile screen") || p.includes("checkout screen")) {
    return "generate_screen";
  }
  if (p.includes("theme") || p.includes("dark mode") || p.includes("color palette") || p.includes("font")) {
    return "modify_theme";
  }
  if (p.includes("layout") || p.includes("spacing") || p.includes("responsive") || p.includes("grid")) {
    return "modify_layout";
  }
  if (opts.hasSelectedComponent || p.includes("this button") || p.includes("selected")) {
    return "modify_component";
  }
  if (p.includes("explain") || p.includes("why") || p.includes("how")) {
    return "explain";
  }
  return "modify_component";
}

export interface RouteDecision {
  providerId: AIProviderId;
  model: ModelCapabilities;
  deterministicFastPath: boolean;
  reason: string;
}

export function routeModel(params: {
  intent: AIIntent;
  mode: ModelRoutingMode;
  preferredProvider?: AIProviderId;
  preferredModel?: string;
  availableProviders: AIProviderId[];
  hasImages?: boolean;
}): RouteDecision {
  // Deterministic zero-cost fast path for straightforward local component style tweaks or accessibility audits
  if (params.intent === "review_and_accessibility") {
    const fixture = MODEL_REGISTRY.find((m) => m.providerId === "test-fixture")!;
    return {
      providerId: "test-fixture",
      model: fixture,
      deterministicFastPath: true,
      reason: "Deterministic accessibility & layout validator executes locally with zero token spend.",
    };
  }

  const usable = MODEL_REGISTRY.filter(
    (m) =>
      params.availableProviders.includes(m.providerId) &&
      (!params.hasImages || m.vision),
  );

  // Manual override when provider key is configured
  if (params.preferredProvider && params.availableProviders.includes(params.preferredProvider)) {
    const match =
      usable.find((m) => m.providerId === params.preferredProvider && m.modelId === params.preferredModel) ??
      usable.find((m) => m.providerId === params.preferredProvider);
    if (match) {
      return {
        providerId: match.providerId,
        model: match,
        deterministicFastPath: false,
        reason: `Manual provider selection (${match.label}).`,
      };
    }
  }

  if (usable.length === 0 || (usable.length === 1 && usable[0]?.providerId === "test-fixture")) {
    const fixture = MODEL_REGISTRY.find((m) => m.providerId === "test-fixture")!;
    return {
      providerId: "test-fixture",
      model: fixture,
      deterministicFastPath: false,
      reason: "No live AI API keys configured; routed to deterministic Test Provider.",
    };
  }

  const nonTest = usable.filter((m) => !m.isTestFixture);

  if (params.mode === "fast" || params.intent === "modify_component" || params.intent === "modify_theme") {
    const fast = [...nonTest].sort((a, b) => a.outputCostPer1MUsd - b.outputCostPer1MUsd)[0]!;
    return { providerId: fast.providerId, model: fast, deterministicFastPath: false, reason: "Fast mode routed to lowest-latency model." };
  }

  if (params.mode === "advanced" || params.intent === "generate_application") {
    const strong =
      nonTest.find((m) => m.modelId === "gpt-4.1" || m.modelId === "claude-sonnet-4-5" || m.modelId === "gemini-2.5-pro") ??
      nonTest[0]!;
    return { providerId: strong.providerId, model: strong, deterministicFastPath: false, reason: "Complex structured planning routed to flagship model." };
  }

  const balanced = nonTest[0]!;
  return { providerId: balanced.providerId, model: balanced, deterministicFastPath: false, reason: "Balanced auto-routing selection." };
}
