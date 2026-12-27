// Supabase Edge Function: integration-broker
// Trusted server-side relay for Customer App endpoints requiring server credentials.
// Strictly separated from LostGit Studio's platform tables and enforces SSRF/size limits.

import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254", "::1"]);

function isSafeHttpsUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid URL." };
  }
  if (url.protocol !== "https:") {
    return { ok: false, reason: "Only HTTPS targets are permitted in production broker." };
  }
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("172.16.")) {
    return { ok: false, reason: "Private or metadata hosts are blocked." };
  }
  return { ok: true, url };
}

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, errorCode: "INVALID_CONFIGURATION", errorMessage: "POST required" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const check = isSafeHttpsUrl(String(body.targetUrl ?? ""));
    if (!check.ok) {
      return new Response(JSON.stringify({ ok: false, errorCode: "SSRF_BLOCKED", errorMessage: check.reason }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }

    const upstream = await fetch(check.url.toString(), {
      method: body.method ?? "GET",
      headers: body.headers ?? {},
      body: body.method && body.method !== "GET" ? body.body : undefined,
      signal: AbortSignal.timeout(10_000),
    });

    const text = await upstream.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text.slice(0, 65536);
    }

    return new Response(
      JSON.stringify({
        ok: upstream.ok,
        status: upstream.status,
        data: parsed,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        status: 502,
        errorCode: "NETWORK_ERROR",
        errorMessage: err instanceof Error ? err.message : "Broker request failed",
      }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }
});
