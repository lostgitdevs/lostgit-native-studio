import type { AIProviderId, ModelCapabilities } from "@/features/ai/types";

export const MODEL_REGISTRY: ModelCapabilities[] = [
  {
    providerId: "openai",
    modelId: "gpt-4.1",
    label: "GPT-4.1",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: true,
    contextWindow: 1_000_000,
    maxOutputTokens: 16_384,
    inputCostPer1MUsd: 2.0,
    outputCostPer1MUsd: 8.0,
  },
  {
    providerId: "openai",
    modelId: "gpt-4.1-mini",
    label: "GPT-4.1 Mini",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: true,
    contextWindow: 1_000_000,
    maxOutputTokens: 16_384,
    inputCostPer1MUsd: 0.4,
    outputCostPer1MUsd: 1.6,
  },
  {
    providerId: "anthropic",
    modelId: "claude-sonnet-4-5",
    label: "Claude Sonnet 4.5",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: true,
    contextWindow: 200_000,
    maxOutputTokens: 8_192,
    inputCostPer1MUsd: 3.0,
    outputCostPer1MUsd: 15.0,
  },
  {
    providerId: "anthropic",
    modelId: "claude-opus-4-1",
    label: "Claude Opus 4.1",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: true,
    contextWindow: 200_000,
    maxOutputTokens: 8_192,
    inputCostPer1MUsd: 15.0,
    outputCostPer1MUsd: 75.0,
  },
  {
    providerId: "gemini",
    modelId: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: true,
    contextWindow: 1_000_000,
    maxOutputTokens: 16_384,
    inputCostPer1MUsd: 1.25,
    outputCostPer1MUsd: 10.0,
  },
  {
    providerId: "gemini",
    modelId: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: true,
    contextWindow: 1_000_000,
    maxOutputTokens: 8_192,
    inputCostPer1MUsd: 0.15,
    outputCostPer1MUsd: 0.6,
  },
  {
    providerId: "test-fixture",
    modelId: "lostgit-fixture-v1",
    label: "Deterministic Test Provider",
    text: true,
    structuredOutput: true,
    vision: true,
    streaming: true,
    toolCalling: false,
    contextWindow: 128_000,
    maxOutputTokens: 8_192,
    inputCostPer1MUsd: 0,
    outputCostPer1MUsd: 0,
    isTestFixture: true,
  },
];

export function getModelCapabilities(providerId: AIProviderId, modelId: string): ModelCapabilities | null {
  return (
    MODEL_REGISTRY.find((m) => m.providerId === providerId && m.modelId === modelId) ??
    MODEL_REGISTRY.find((m) => m.providerId === providerId) ??
    null
  );
}

export function estimateCostUsd(model: ModelCapabilities, inputTokens: number, outputTokens: number): number {
  const inCost = (inputTokens / 1_000_000) * model.inputCostPer1MUsd;
  const outCost = (outputTokens / 1_000_000) * model.outputCostPer1MUsd;
  return Number((inCost + outCost).toFixed(6));
}
