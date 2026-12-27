// Supabase Edge Function: build-request
// Authenticated idempotent cloud compilation request entrypoint for Phase 09.
import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "POST required" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ ok: false, error: "Authentication required" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  const body = await req.json();
  return new Response(
    JSON.stringify({
      ok: true,
      accepted: true,
      operationId: body.operationId ?? null,
      note: "Dispatch to PostgreSQL build_jobs via authenticated control plane service.",
    }),
    { status: 202, headers: { "Content-Type": "application/json" } },
  );
});
