import { evaluateExpression, resolvePath, type ExpressionContext } from "@/features/integrations/bindings/expressionEngine";
import { normalizeHttpStatusToErrorCode, type AdapterExecutionContext } from "@/features/integrations/providers/adapter";
import { sanitizeHeadersForLog, validateExternalEndpointUrl } from "@/features/integrations/security/redaction";
import type {
  DataSourceDefinition,
  NormalizedOperationResult,
  RestHttpMethod,
  RestOperationDefinition,
} from "@/features/integrations/types";

export async function executeRestOperation(
  dataSource: DataSourceDefinition,
  operation: RestOperationDefinition,
  ctx?: AdapterExecutionContext,
): Promise<NormalizedOperationResult<unknown>> {
  const start = performance.now();
  const env = dataSource.environments[dataSource.activeEnvironment];
  if (!env?.baseUrl) {
    return {
      ok: false,
      status: 400,
      data: null,
      errorCode: "INVALID_CONFIGURATION",
      errorMessage: "REST base URL is missing.",
      latencyMs: 1,
    };
  }

  const lower = env.baseUrl.toLowerCase();
  if (lower.startsWith("fixture://") || lower.startsWith("mock://")) {
    return {
      ok: true,
      status: 200,
      data: {
        fixture: true,
        operation: operation.name,
        method: operation.method,
        path: operation.path,
        items: [{ id: "rest_1", title: "Sample API Result", status: "ok" }],
      },
      latencyMs: 4,
    };
  }

  const cleanBase = env.baseUrl.replace(/\/$/, "");
  const cleanPath = operation.path.startsWith("/") ? operation.path : `/${operation.path}`;
  const fullUrlRaw = `${cleanBase}${cleanPath}`;
  const urlCheck = validateExternalEndpointUrl(fullUrlRaw, { allowLocalDevHost: env.allowLocalDevHost });
  if (!urlCheck.ok) {
    return {
      ok: false,
      status: 403,
      data: null,
      errorCode: "SSRF_BLOCKED",
      errorMessage: urlCheck.reason,
      latencyMs: 1,
    };
  }

  const url = new URL(urlCheck.url.toString());
  for (const [k, expr] of Object.entries(operation.queryParams ?? {})) {
    const val = ctx?.envVars ? evaluateExpression(expr, ctx.envVars) : expr;
    if (val !== undefined && val !== "") {
      url.searchParams.set(k, String(val));
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(env.headers ?? {}),
    ...(operation.headers ?? {}),
  };

  if (operation.authMode === "bearer_customer" && ctx?.customerAccessToken) {
    headers.Authorization = `Bearer ${ctx.customerAccessToken}`;
  }

  if (operation.authMode === "server_broker") {
    const fetchFn = ctx?.fetchImpl ?? fetch;
    try {
      const res = await fetchFn("/api/integrations/broker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataSourceId: dataSource.id,
          credentialReference: env.credentialReference ?? null,
          targetUrl: url.toString(),
          method: operation.method,
          headers,
          body: operation.bodyTemplate,
          allowLocalDevHost: Boolean(env.allowLocalDevHost),
        }),
        signal: AbortSignal.timeout(ctx?.timeoutMs ?? 10000),
      });
      const json = (await res.json()) as NormalizedOperationResult<unknown>;
      return {
        ...json,
        latencyMs: json.latencyMs ?? Math.round(performance.now() - start),
      };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        data: null,
        errorCode: "NETWORK_ERROR",
        errorMessage: err instanceof Error ? err.message : "Trusted API broker request failed.",
        latencyMs: Math.round(performance.now() - start),
      };
    }
  }

  const body =
    operation.method !== "GET" && operation.bodyTemplate
      ? String(ctx?.envVars ? evaluateExpression(operation.bodyTemplate, ctx.envVars) : operation.bodyTemplate)
      : undefined;

  if (body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const fetchFn = ctx?.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(url.toString(), {
      method: operation.method,
      headers,
      body,
      signal: AbortSignal.timeout(ctx?.timeoutMs ?? 10000),
    });
    const latencyMs = Math.round(performance.now() - start);
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: parsed,
        errorCode: normalizeHttpStatusToErrorCode(res.status),
        errorMessage: `HTTP ${res.status} ${res.statusText}`,
        latencyMs,
        headers: sanitizeHeadersForLog(Object.fromEntries(res.headers.entries())),
      };
    }

    const extracted =
      operation.responsePath && parsed && typeof parsed === "object"
        ? resolvePath({ queries: { root: parsed } } as ExpressionContext, `queries.root.${operation.responsePath}`) ?? parsed
        : parsed;

    return {
      ok: true,
      status: res.status,
      data: extracted,
      latencyMs,
      headers: sanitizeHeadersForLog(Object.fromEntries(res.headers.entries())),
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "TimeoutError";
    return {
      ok: false,
      status: isAbort ? 408 : 503,
      data: null,
      errorCode: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message : "Network request failed.",
      latencyMs: Math.round(performance.now() - start),
    };
  }
}

export function importOpenApiSpec(
  rawSpec: unknown,
  dataSourceId: string,
): { operations: RestOperationDefinition[]; warnings: string[]; baseUrl?: string } {
  const warnings: string[] = [];
  if (!rawSpec || typeof rawSpec !== "object") {
    return { operations: [], warnings: ["OpenAPI document must be a JSON object."] };
  }

  const spec = rawSpec as {
    servers?: { url?: string }[];
    paths?: Record<string, Record<string, { operationId?: string; summary?: string; parameters?: { name: string; in: string }[] }>>;
  };

  if (!spec.paths || typeof spec.paths !== "object") {
    return { operations: [], warnings: ["No paths found in OpenAPI specification."] };
  }

  const allowedMethods = new Set<RestHttpMethod>(["GET", "POST", "PUT", "PATCH", "DELETE"]);
  const operations: RestOperationDefinition[] = [];

  for (const [pathKey, methodsObj] of Object.entries(spec.paths)) {
    if (!methodsObj || typeof methodsObj !== "object") continue;
    for (const [m, op] of Object.entries(methodsObj)) {
      const upper = m.toUpperCase() as RestHttpMethod;
      if (!allowedMethods.has(upper)) continue;
      const queryParams: Record<string, string> = {};
      for (const param of op.parameters ?? []) {
        if (param.in === "query" && param.name) {
          queryParams[param.name] = "";
        }
      }
      operations.push({
        id: `rest_${operations.length + 1}_${upper.toLowerCase()}`,
        name: op.operationId || op.summary || `${upper} ${pathKey}`,
        dataSourceId,
        method: upper,
        path: pathKey,
        queryParams,
        headers: {},
        authMode: "none",
      });
    }
  }

  if (operations.length === 0) {
    warnings.push("No supported HTTP operations (GET/POST/PUT/PATCH/DELETE) detected.");
  }

  return {
    operations,
    warnings,
    baseUrl: spec.servers?.[0]?.url,
  };
}
