import { NextResponse } from "next/server";
import { MODEL_REGISTRY } from "@/features/ai/providers/registry";
import { getServerAIProviderStatuses } from "@/features/ai/providers/adapters";

export async function GET() {
  const statuses = getServerAIProviderStatuses();
  return NextResponse.json({
    ok: true,
    providers: statuses.map((s) => ({
      id: s.id,
      configured: s.configured,
      paidEnabled: s.paidEnabled,
      defaultModel: s.defaultModel,
    })),
    models: MODEL_REGISTRY,
  });
}
