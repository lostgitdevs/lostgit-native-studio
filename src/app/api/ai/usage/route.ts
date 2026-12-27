import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, source: "local", events: [], monthlyBudgetUsd: 25 });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, source: "local", events: [], monthlyBudgetUsd: 25 });
  }
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) {
    return NextResponse.json({ ok: false, code: "AI_PERMISSION_DENIED", message: "Authentication required." }, { status: 401 });
  }
  return NextResponse.json({ ok: true, source: "supabase", monthlyBudgetUsd: Number(process.env.AI_MONTHLY_BUDGET_USD ?? 25) });
}
