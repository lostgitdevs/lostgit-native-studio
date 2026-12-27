import type { ApplicationIntegrations, IntegrationDiagnostic } from "@/features/integrations/types";

const SENSITIVE_HEADER_KEYS = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "apikey",
  "x-supabase-service-role",
  "x-firebase-admin-secret",
  "x-secret-key",
]);

const SECRET_PATTERNS: RegExp[] = [
  /service_role/i,
  /\bsk_[a-z0-9]{12,}/i,
  /\bsk-[a-zA-Z0-9]{16,}/,
  /\bsb_secret_[a-zA-Z0-9_-]{8,}/,
  /\bAIza[0-9A-Za-z_-]{35}/,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/i,
  /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/i,
];

export function redactStringSecrets(input: string): string {
  let out = input;
  for (const pat of SECRET_PATTERNS) {
    out = out.replace(new RegExp(pat.source, pat.flags.includes("g") ? pat.flags : `${pat.flags}g`), "[REDACTED]");
  }
  return out;
}

export function sanitizeHeadersForLog(headers?: Record<string, string>): Record<string, string> {
  if (!headers) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (SENSITIVE_HEADER_KEYS.has(k.toLowerCase())) {
      result[k] = "[REDACTED]";
    } else {
      result[k] = redactStringSecrets(v);
    }
  }
  return result;
}

export function containsConfidentialSecret(value: string): boolean {
  if (!value) return false;
  return SECRET_PATTERNS.some((pat) => pat.test(value));
}

function isPrivateOrLoopbackIPv4(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true; // Cloud metadata + link-local
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export function validateExternalEndpointUrl(
  rawUrl: string,
  options?: { allowLocalDevHost?: boolean },
): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: `Unsupported protocol "${parsed.protocol}". Only http/https allowed.` };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "169.254.169.254" || host === "metadata.google.internal") {
    return { ok: false, reason: "Cloud instance metadata endpoints are strictly blocked." };
  }

  const isLocalHost = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0";
  if (isLocalHost) {
    if (options?.allowLocalDevHost && parsed.protocol === "http:") {
      return { ok: true, url: parsed };
    }
    return { ok: false, reason: "Loopback/localhost endpoints are blocked unless allowLocalDevHost is enabled." };
  }

  if (isPrivateOrLoopbackIPv4(host) || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) {
    return { ok: false, reason: "Private network IP ranges are blocked against SSRF." };
  }

  if (parsed.protocol === "http:" && !options?.allowLocalDevHost) {
    return { ok: false, reason: "Remote backend connections must use HTTPS." };
  }

  return { ok: true, url: parsed };
}

export function runIntegrationDiagnostics(integrations: ApplicationIntegrations): IntegrationDiagnostic[] {
  const diagnostics: IntegrationDiagnostic[] = [];
  const sourceIds = new Set(integrations.dataSources.map((d) => d.id));
  const queryIds = new Set(integrations.queries.map((q) => q.id));

  for (const ds of integrations.dataSources) {
    const env = ds.environments[ds.activeEnvironment];
    if (!env?.baseUrl) {
      diagnostics.push({
        id: `diag_${ds.id}_url`,
        severity: "error",
        code: "INVALID_CONFIGURATION",
        targetType: "dataSource",
        targetId: ds.id,
        targetName: ds.name,
        message: `Data source "${ds.name}" (${ds.activeEnvironment}) has no base URL configured.`,
        remediation: "Set a valid HTTPS base URL in the Connections tab.",
      });
    } else {
      const check = validateExternalEndpointUrl(env.baseUrl, { allowLocalDevHost: env.allowLocalDevHost });
      if (!check.ok) {
        diagnostics.push({
          id: `diag_${ds.id}_ssrf`,
          severity: "warning",
          code: "SSRF_BLOCKED",
          targetType: "dataSource",
          targetId: ds.id,
          targetName: ds.name,
          message: `Endpoint URL for "${ds.name}": ${check.reason}`,
          remediation: "Use an HTTPS public endpoint or enable explicit local dev mode.",
        });
      }
    }

    const headerValues = Object.values(env?.headers ?? {}).join(" ");
    if (containsConfidentialSecret(headerValues) || (env?.publishableKey && /service_role|sb_secret_/i.test(env.publishableKey))) {
      diagnostics.push({
        id: `diag_${ds.id}_secret`,
        severity: "error",
        code: "SECURITY_WARNING",
        targetType: "dataSource",
        targetId: ds.id,
        targetName: ds.name,
        message: `Potential confidential key detected inside client config for "${ds.name}".`,
        remediation: "Move secret keys into server-side credential references; never store service-role keys in client schemas.",
      });
    }
  }

  for (const q of integrations.queries) {
    if (!sourceIds.has(q.dataSourceId)) {
      diagnostics.push({
        id: `diag_${q.id}_missing_ds`,
        severity: "error",
        code: "INVALID_CONFIGURATION",
        targetType: "query",
        targetId: q.id,
        targetName: q.name,
        message: `Query "${q.name}" references missing data source "${q.dataSourceId}".`,
        remediation: "Assign an active data source in the Visual Query Builder.",
      });
    }
  }

  for (const sub of integrations.realtimeSubscriptions) {
    if (!queryIds.has(sub.targetQueryId)) {
      diagnostics.push({
        id: `diag_${sub.id}_missing_q`,
        severity: "warning",
        code: "UNBOUND_QUERY",
        targetType: "dataSource",
        targetId: sub.id,
        targetName: sub.name,
        message: `Realtime subscription "${sub.name}" targets unknown query "${sub.targetQueryId}".`,
        remediation: "Link the subscription to a valid Visual Query.",
      });
    }
  }

  if (integrations.authConfig?.enabled && !sourceIds.has(integrations.authConfig.dataSourceId)) {
    diagnostics.push({
      id: "diag_auth_missing_ds",
      severity: "error",
      code: "MISSING_CREDENTIALS",
      targetType: "auth",
      targetId: "authConfig",
      targetName: "Customer Authentication",
      message: "Customer authentication is enabled without a connected Supabase or Firebase data source.",
      remediation: "Select a customer backend data source in Authentication configuration.",
    });
  }

  return diagnostics;
}
