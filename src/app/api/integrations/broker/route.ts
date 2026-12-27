import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizeHttpStatusToErrorCode } from "@/features/integrations/providers/adapter";
import {
  redactStringSecrets,
  sanitizeHeadersForLog,
  validateExternalEndpointUrl,
} from "@/features/integrations/security/redaction";

const BrokerRequestSchema = z.object({
  dataSourceId: z.string().min(1),
  credentialReference: z.string().nullable().optional(),
  targetUrl: z.string().min(1),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  headers: z.record(z.string(), z.string()).default({}),
  body: z.string().optional(),
  allowLocalDevHost: z.boolean().optional(),
});

/**
 * Trusted server-side API broker for Customer App endpoints requiring server credentials
 * or CORS-bypassing HTTP calls. Never echoes secret keys or raw Authorization headers back.
 */
export async function POST(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  const start = performance.now();
  let parsedBody: unknown;
  try {
    parsedBody = await req.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        status: 400,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: "Invalid JSON payload.",
        latencyMs: 1,
      },
      { status: 400 },
    );
  }

  const checked = BrokerRequestSchema.safeParse(parsedBody);
  if (!checked.success) {
    return NextResponse.json(
      {
        ok: false,
        status: 400,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: checked.error.issues[0]?.message ?? "Invalid broker request.",
        latencyMs: 1,
      },
      { status: 400 },
    );
  }

  const { targetUrl, method, headers, body, credentialReference, allowLocalDevHost } = checked.data;

  // Enforce strict SSRF protection
  const urlGuard = validateExternalEndpointUrl(targetUrl, {
    allowLocalDevHost: Boolean(allowLocalDevHost && process.env.NODE_ENV !== "production"),
  });
  if (!urlGuard.ok) {
    return NextResponse.json(
      {
        ok: false,
        status: 403,
        data: null,
        errorCode: "SSRF_BLOCKED",
        errorMessage: urlGuard.reason,
        latencyMs: Math.round(performance.now() - start),
      },
      { status: 403 },
    );
  }

  // Strip caller-supplied secrets; resolve server-only reference via controlled env naming
  const outboundHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const lk = k.toLowerCase();
    if (lk === "host" || lk === "cookie" || lk === "set-cookie") continue;
    outboundHeaders[k] = v;
  }

  if (credentialReference) {
    const safeEnvName = `LOSTGIT_INTEGRATION_SECRET_${credentialReference.replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase()}`;
    const resolvedSecret = process.env[safeEnvName];
    if (resolvedSecret) {
      outboundHeaders.Authorization = resolvedSecret.startsWith("Bearer ")
        ? resolvedSecret
        : `Bearer ${resolvedSecret}`;
    }
  }

  if (urlGuard.url.protocol === "mock:" || urlGuard.url.hostname.endsWith(".invalid")) {
    return NextResponse.json({
      ok: true,
      status: 200,
      data: { proxied: true, sandbox: true },
      latencyMs: Math.round(performance.now() - start),
    });
  }

  try {
    const upstream = await fetch(urlGuard.url.toString(), {
      method,
      headers: outboundHeaders,
      body: method !== "GET" ? body : undefined,
      signal: AbortSignal.timeout(10_000),
    });

    const latencyMs = Math.round(performance.now() - start);
    const rawText = await upstream.text();
    let data: unknown = rawText;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = redactStringSecrets(rawText.slice(0, 100_000));
    }

    if (!upstream.ok) {
      return NextResponse.json({
        ok: false,
        status: upstream.status,
        data,
        errorCode: normalizeHttpStatusToErrorCode(upstream.status),
        errorMessage: `Upstream API returned HTTP ${upstream.status}`,
        latencyMs,
        headers: sanitizeHeadersForLog(Object.fromEntries(upstream.headers.entries())),
      });
    }

    return NextResponse.json({
      ok: true,
      status: upstream.status,
      data,
      latencyMs,
      headers: sanitizeHeadersForLog(Object.fromEntries(upstream.headers.entries())),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return NextResponse.json(
      {
        ok: false,
        status: isTimeout ? 408 : 502,
        data: null,
        errorCode: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
        errorMessage: err instanceof Error ? redactStringSecrets(err.message) : "Upstream request failed.",
        latencyMs: Math.round(performance.now() - start),
      },
      { status: isTimeout ? 408 : 502 },
    );
  }
}
