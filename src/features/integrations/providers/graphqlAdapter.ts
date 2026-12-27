import { evaluateExpression, resolvePath, type ExpressionContext } from "@/features/integrations/bindings/expressionEngine";
import { normalizeHttpStatusToErrorCode, type AdapterExecutionContext } from "@/features/integrations/providers/adapter";
import { validateExternalEndpointUrl } from "@/features/integrations/security/redaction";
import type {
  DataSourceDefinition,
  GraphQLOperationDefinition,
  NormalizedOperationResult,
} from "@/features/integrations/types";

export function validateGraphQLDocument(doc: string): { ok: true } | { ok: false; error: string } {
  const trimmed = doc.trim();
  if (!trimmed) return { ok: false, error: "GraphQL document cannot be empty." };
  if (!/^(query|mutation|\{)/i.test(trimmed)) {
    return { ok: false, error: "GraphQL document must start with query, mutation, or {." };
  }
  const openCount = (trimmed.match(/\{/g) ?? []).length;
  const closeCount = (trimmed.match(/\}/g) ?? []).length;
  if (openCount === 0 || openCount !== closeCount) {
    return { ok: false, error: "Mismatched curly braces in GraphQL selection set." };
  }
  return { ok: true };
}

export async function executeGraphQLOperation(
  dataSource: DataSourceDefinition,
  operation: GraphQLOperationDefinition,
  ctx?: AdapterExecutionContext,
): Promise<NormalizedOperationResult<unknown>> {
  const start = performance.now();
  const docCheck = validateGraphQLDocument(operation.document);
  if (!docCheck.ok) {
    return {
      ok: false,
      status: 400,
      data: null,
      errorCode: "SCHEMA_MISMATCH",
      errorMessage: docCheck.error,
      latencyMs: 1,
    };
  }

  const env = dataSource.environments[dataSource.activeEnvironment];
  const lower = (env?.baseUrl ?? "").toLowerCase();

  const resolvedVars: Record<string, unknown> = {};
  for (const [k, expr] of Object.entries(operation.variablesTemplate ?? {})) {
    resolvedVars[k] = ctx?.envVars ? evaluateExpression(expr, ctx.envVars) : expr;
  }

  if (!lower || lower.startsWith("fixture://") || lower.startsWith("mock://")) {
    return {
      ok: true,
      status: 200,
      data: {
        fixture: true,
        operation: operation.name,
        variables: resolvedVars,
        items: [{ id: "gql_1", name: "GraphQL Fixture Item" }],
      },
      latencyMs: 4,
    };
  }

  const endpoint = `${env.baseUrl.replace(/\/$/, "")}${operation.endpointPath ?? "/graphql"}`;
  const urlCheck = validateExternalEndpointUrl(endpoint, { allowLocalDevHost: env.allowLocalDevHost });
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

  const fetchFn = ctx?.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(urlCheck.url.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.headers ?? {}),
        ...(ctx?.customerAccessToken ? { Authorization: `Bearer ${ctx.customerAccessToken}` } : {}),
      },
      body: JSON.stringify({
        query: operation.document,
        variables: resolvedVars,
      }),
      signal: AbortSignal.timeout(ctx?.timeoutMs ?? 10000),
    });

    const latencyMs = Math.round(performance.now() - start);
    const json = (await res.json()) as { data?: unknown; errors?: { message?: string }[] };
    if (!res.ok || (json.errors && json.errors.length > 0)) {
      return {
        ok: false,
        status: res.ok ? 400 : res.status,
        data: json,
        errorCode: res.ok ? "SCHEMA_MISMATCH" : normalizeHttpStatusToErrorCode(res.status),
        errorMessage: json.errors?.[0]?.message ?? `GraphQL HTTP ${res.status}`,
        latencyMs,
      };
    }

    const extracted =
      operation.responsePath && json.data && typeof json.data === "object"
        ? resolvePath({ queries: { root: json.data } } as ExpressionContext, `queries.root.${operation.responsePath}`) ?? json.data
        : json.data;

    return {
      ok: true,
      status: res.status,
      data: extracted,
      latencyMs,
    };
  } catch (err) {
    return {
      ok: false,
      status: 503,
      data: null,
      errorCode: "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message : "GraphQL network failure",
      latencyMs: Math.round(performance.now() - start),
    };
  }
}
