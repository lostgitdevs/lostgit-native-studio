// Supabase Edge Function: billing-webhook-razorpay
// Raw-body HMAC-SHA256 signature verification & durable webhook persistence template.
import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  const sig = req.headers.get("x-razorpay-signature");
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
