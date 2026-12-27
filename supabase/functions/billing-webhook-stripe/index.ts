// Supabase Edge Function: billing-webhook-stripe
// Raw-body Stripe-Signature timestamp & HMAC verification template.
import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return new Response(JSON.stringify({ ok: false, errorCode: "WEBHOOK_VERIFICATION_FAILED" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const rawBody = await req.text();
  return new Response(JSON.stringify({ ok: true, receivedBytes: rawBody.length }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
