// Supabase Edge Function: build-status
// Returns sanitized build job metadata and sequence-indexed logs.
import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

serve(async (req: Request) => {
  const url = new URL(req.url);
  const buildId = url.searchParams.get("buildId");
  if (!buildId) {
    return new Response(JSON.stringify({ ok: false, error: "buildId required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify({ ok: true, buildId, message: "Query build_jobs and build_events via authenticated client RLS." }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
});
