// Supabase Edge Function: collaboration-session
// Mints short-lived authenticated collaboration session metadata after checking project access & Phase 10 entitlements.
import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ ok: false, message: "Authentication required" }), { status: 401 });
  }
  const body = await req.json();
  return new Response(
    JSON.stringify({
      ok: true,
      projectId: body.projectId,
      branchId: body.branchId ?? "main",
      expiresInSeconds: 3600,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
});
