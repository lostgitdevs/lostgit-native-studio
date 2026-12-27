import { NextResponse } from "next/server";
import { z } from "zod";
import { executeServerAIGeneration } from "@/features/ai/providers/adapters";
import type { AIContextPayload, ApplicationPlan, ModelRoutingMode } from "@/features/ai/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const RequestSchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  context: z.record(z.string(), z.unknown()),
  mode: z.enum(["auto", "fast", "balanced", "advanced"]).default("auto"),
  preferredProvider: z.enum(["openai", "anthropic", "gemini", "test-fixture"]).optional(),
  preferredModel: z.string().optional(),
  approvedPlan: z.record(z.string(), z.unknown()).optional(),
  hasAttachment: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (!data.user) {
          return NextResponse.json(
            { ok: false, code: "AI_PERMISSION_DENIED", message: "Sign in to access cloud AI generation." },
            { status: 401 },
          );
        }
      }
    }

    const body = await request.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, code: "AI_REQUEST_INVALID", message: parsed.error.issues[0]?.message ?? "Invalid AI request." },
        { status: 400 },
      );
    }

    const res = await executeServerAIGeneration({
      prompt: parsed.data.prompt,
      context: parsed.data.context as unknown as AIContextPayload,
      mode: parsed.data.mode as ModelRoutingMode,
      preferredProvider: parsed.data.preferredProvider,
      preferredModel: parsed.data.preferredModel,
      approvedPlan: parsed.data.approvedPlan as unknown as ApplicationPlan | undefined,
      hasAttachment: parsed.data.hasAttachment,
      signal: request.signal,
    });

    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { ok: false, code: "AI_GENERATION_CANCELLED", message: "Generation cancelled by user." },
        { status: 499 },
      );
    }
    return NextResponse.json(
      { ok: false, code: "AI_PROVIDER_UNAVAILABLE", message: err instanceof Error ? err.message : "AI gateway error" },
      { status: 500 },
    );
  }
}
