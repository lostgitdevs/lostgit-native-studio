import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { evaluateExpression } from "@/features/integrations/bindings/expressionEngine";
import {
  applyQueryInMemory,
  matchesFilterClause,
  normalizeHttpStatusToErrorCode,
  resolveFilterValue,
  type AdapterExecutionContext,
  type DataSourceAdapter,
} from "@/features/integrations/providers/adapter";
import type {
  CustomerAuthSession,
  CustomerTableSchema,
  DataSourceDefinition,
  MutationDefinition,
  NormalizedOperationResult,
  QueryDefinition,
} from "@/features/integrations/types";

function isFixtureEndpoint(baseUrl: string): boolean {
  const lower = baseUrl.trim().toLowerCase();
  return (
    !lower ||
    lower.startsWith("fixture://") ||
    lower.startsWith("mock://") ||
    lower.includes("demo.supabase.co")
  );
}

/**
 * Spawns an ISOLATED Supabase client exclusively for the customer's generated app preview.
 * Uses a custom storageKey namespace (`lostgit_customer_app_${dataSource.id}`) and never
 * touches LostGit Studio's platform client (`src/lib/supabase/client.ts`).
 */
export function createIsolatedCustomerSupabaseClient(
  dataSource: DataSourceDefinition,
): SupabaseClient | null {
  const env = dataSource.environments[dataSource.activeEnvironment];
  if (!env?.baseUrl || !env.publishableKey || isFixtureEndpoint(env.baseUrl)) {
    return null;
  }
  return createClient(env.baseUrl, env.publishableKey, {
    auth: {
      storageKey: `lostgit_customer_app_${dataSource.id}_${dataSource.activeEnvironment}`,
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: env.headers ?? {},
    },
  });
}

export class SupabaseCustomerAdapter implements DataSourceAdapter {
  async testConnection(
    dataSource: DataSourceDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<{ latencyMs: number; mode: "live" | "fixture"; detail: string }>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    if (!env?.baseUrl) {
      return {
        ok: false,
        status: 400,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: "Supabase project URL is required.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    if (isFixtureEndpoint(env.baseUrl)) {
      const latencyMs = Math.max(4, Math.round(performance.now() - start));
      return {
        ok: true,
        status: 200,
        data: { latencyMs, mode: "fixture", detail: `Isolated sandbox active (${dataSource.activeEnvironment})` },
        latencyMs,
      };
    }

    if (!env.publishableKey) {
      return {
        ok: false,
        status: 401,
        data: null,
        errorCode: "MISSING_CREDENTIALS",
        errorMessage: "Customer publishable/anon key is required for live Supabase connections.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    const fetchFn = ctx?.fetchImpl ?? fetch;
    try {
      const res = await fetchFn(`${env.baseUrl.replace(/\/$/, "")}/rest/v1/`, {
        method: "GET",
        headers: {
          apikey: env.publishableKey,
          Authorization: `Bearer ${ctx?.customerAccessToken ?? env.publishableKey}`,
        },
        signal: AbortSignal.timeout(ctx?.timeoutMs ?? 8000),
      });
      const latencyMs = Math.round(performance.now() - start);
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data: null,
          errorCode: normalizeHttpStatusToErrorCode(res.status),
          errorMessage: `Supabase health check returned HTTP ${res.status}`,
          latencyMs,
        };
      }
      return {
        ok: true,
        status: res.status,
        data: { latencyMs, mode: "live", detail: "Live Supabase REST & Auth endpoint reachable" },
        latencyMs,
      };
    } catch (err) {
      return {
        ok: false,
        status: 503,
        data: null,
        errorCode: "NETWORK_ERROR",
        errorMessage: err instanceof Error ? err.message : "Failed to reach Supabase instance",
        latencyMs: Math.round(performance.now() - start),
      };
    }
  }

  async introspectSchema(
    dataSource: DataSourceDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<CustomerTableSchema[]>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    const seedTables = (ctx?.tables ?? []).filter((t) => t.dataSourceId === dataSource.id);
    if (!env?.baseUrl || isFixtureEndpoint(env.baseUrl)) {
      return {
        ok: true,
        status: 200,
        data: seedTables,
        latencyMs: Math.max(2, Math.round(performance.now() - start)),
      };
    }

    // Read PostgREST OpenAPI document safely using customer publishable key
    const fetchFn = ctx?.fetchImpl ?? fetch;
    try {
      const res = await fetchFn(`${env.baseUrl.replace(/\/$/, "")}/rest/v1/`, {
        headers: {
          apikey: env.publishableKey ?? "",
          Accept: "application/openapi+json",
        },
        signal: AbortSignal.timeout(ctx?.timeoutMs ?? 8000),
      });
      if (!res.ok) {
        return {
          ok: true,
          status: 200,
          data: seedTables,
          latencyMs: Math.round(performance.now() - start),
        };
      }
      const spec = (await res.json()) as {
        definitions?: Record<string, { properties?: Record<string, { format?: string; type?: string }> }>;
      };
      const discovered: CustomerTableSchema[] = Object.entries(spec.definitions ?? {}).map(([name, def]) => ({
        id: `tbl_${dataSource.id}_${name}`,
        dataSourceId: dataSource.id,
        name,
        rlsEnabled: true,
        columns: Object.entries(def.properties ?? {}).map(([colName, meta]) => ({
          name: colName,
          type:
            meta.format === "uuid"
              ? "uuid"
              : meta.type === "integer" || meta.type === "number"
                ? "number"
                : meta.type === "boolean"
                  ? "boolean"
                  : meta.format?.includes("timestamp")
                    ? "timestamp"
                    : "text",
          primary: colName === "id",
        })),
      }));
      return {
        ok: true,
        status: 200,
        data: discovered.length > 0 ? discovered : seedTables,
        latencyMs: Math.round(performance.now() - start),
      };
    } catch {
      return {
        ok: true,
        status: 200,
        data: seedTables,
        latencyMs: Math.round(performance.now() - start),
      };
    }
  }

  async executeQuery(
    dataSource: DataSourceDefinition,
    query: QueryDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    const table = (ctx?.tables ?? []).find(
      (t) => t.dataSourceId === dataSource.id && t.name === query.table,
    );

    if (!env?.baseUrl || isFixtureEndpoint(env.baseUrl)) {
      const sourceRows = table?.sampleRows ?? [];
      const rows = applyQueryInMemory(sourceRows, query, ctx?.envVars);
      return {
        ok: true,
        status: 200,
        data: rows,
        latencyMs: Math.max(3, Math.round(performance.now() - start)),
      };
    }

    const client = createIsolatedCustomerSupabaseClient(dataSource);
    if (!client) {
      return {
        ok: false,
        status: 400,
        data: null,
        errorCode: "MISSING_CREDENTIALS",
        errorMessage: "Publishable key missing for customer Supabase query.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    const selectCols = query.columns.length > 0 ? query.columns.join(",") : "*";
    let builder = client.from(query.table).select(selectCols);
    for (const f of query.filters) {
      const val = resolveFilterValue(f, ctx?.envVars);
      if (f.optional && (val === undefined || val === null || val === "")) continue;
      if (f.operator === "eq") builder = builder.eq(f.field, val);
      else if (f.operator === "neq") builder = builder.neq(f.field, val);
      else if (f.operator === "gt") builder = builder.gt(f.field, val);
      else if (f.operator === "gte") builder = builder.gte(f.field, val);
      else if (f.operator === "lt") builder = builder.lt(f.field, val);
      else if (f.operator === "lte") builder = builder.lte(f.field, val);
      else if (f.operator === "ilike" || f.operator === "contains") builder = builder.ilike(f.field, `%${String(val ?? "")}%`);
      else if (f.operator === "is_null") builder = builder.is(f.field, null);
    }
    if (query.orderBy?.field) {
      builder = builder.order(query.orderBy.field, { ascending: query.orderBy.direction === "asc" });
    }
    if (query.limit && query.limit > 0) {
      const offset = Math.max(0, query.offset ?? 0);
      builder = builder.range(offset, offset + query.limit - 1);
    }

    const { data, error, status } = await builder;
    const latencyMs = Math.round(performance.now() - start);
    if (error) {
      return {
        ok: false,
        status: status || 400,
        data: null,
        errorCode: normalizeHttpStatusToErrorCode(status || 400),
        errorMessage: error.message,
        latencyMs,
      };
    }
    return {
      ok: true,
      status: status || 200,
      data: (data as unknown as Record<string, unknown>[]) ?? [],
      latencyMs,
    };
  }

  async executeMutation(
    dataSource: DataSourceDefinition,
    mutation: MutationDefinition,
    payload: Record<string, unknown>,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];

    const resolvedRecord: Record<string, unknown> = { ...payload };
    for (const [col, mappingExpr] of Object.entries(mutation.fieldMappings)) {
      if (ctx?.envVars) {
        const computed = evaluateExpression(mappingExpr, ctx.envVars);
        if (computed !== undefined && computed !== "") {
          resolvedRecord[col] = computed;
        }
      } else if (!(col in resolvedRecord)) {
        resolvedRecord[col] = mappingExpr;
      }
    }

    if (!env?.baseUrl || isFixtureEndpoint(env.baseUrl)) {
      const table = (ctx?.tables ?? []).find(
        (t) => t.dataSourceId === dataSource.id && t.name === mutation.table,
      );
      if (table) {
        table.sampleRows = table.sampleRows ?? [];
        if (mutation.operation === "insert" || mutation.operation === "upsert") {
          const row = { id: resolvedRecord.id ?? `row_${Date.now()}`, ...resolvedRecord };
          table.sampleRows = [row, ...table.sampleRows];
          return { ok: true, status: 201, data: [row], latencyMs: Math.max(2, Math.round(performance.now() - start)) };
        }
        if (mutation.operation === "update") {
          const updated: Record<string, unknown>[] = [];
          table.sampleRows = table.sampleRows.map((r) => {
            const matched = mutation.matchFilters.every((f) => matchesFilterClause(r, f, ctx?.envVars));
            if (!matched) return r;
            const nextRow = { ...r, ...resolvedRecord };
            updated.push(nextRow);
            return nextRow;
          });
          return { ok: true, status: 200, data: updated, latencyMs: Math.max(2, Math.round(performance.now() - start)) };
        }
        if (mutation.operation === "delete") {
          const removed: Record<string, unknown>[] = [];
          table.sampleRows = table.sampleRows.filter((r) => {
            const matched = mutation.matchFilters.every((f) => matchesFilterClause(r, f, ctx?.envVars));
            if (matched) removed.push(r);
            return !matched;
          });
          return { ok: true, status: 200, data: removed, latencyMs: Math.max(2, Math.round(performance.now() - start)) };
        }
      }
      return {
        ok: true,
        status: 200,
        data: [resolvedRecord],
        latencyMs: Math.max(2, Math.round(performance.now() - start)),
      };
    }

    const client = createIsolatedCustomerSupabaseClient(dataSource);
    if (!client) {
      return {
        ok: false,
        status: 401,
        data: null,
        errorCode: "MISSING_CREDENTIALS",
        errorMessage: "Customer Supabase publishable key missing.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    if (mutation.operation === "insert") {
      const { data, error, status } = await client.from(mutation.table).insert(resolvedRecord).select();
      return error
        ? { ok: false, status: status || 400, data: null, errorCode: normalizeHttpStatusToErrorCode(status || 400), errorMessage: error.message, latencyMs: Math.round(performance.now() - start) }
        : { ok: true, status: status || 201, data: (data as Record<string, unknown>[]) ?? [], latencyMs: Math.round(performance.now() - start) };
    }

    if (mutation.operation === "upsert") {
      const { data, error, status } = await client.from(mutation.table).upsert(resolvedRecord).select();
      return error
        ? { ok: false, status: status || 400, data: null, errorCode: normalizeHttpStatusToErrorCode(status || 400), errorMessage: error.message, latencyMs: Math.round(performance.now() - start) }
        : { ok: true, status: status || 200, data: (data as Record<string, unknown>[]) ?? [], latencyMs: Math.round(performance.now() - start) };
    }

    if (mutation.operation === "update") {
      let q = client.from(mutation.table).update(resolvedRecord);
      for (const f of mutation.matchFilters) {
        q = q.eq(f.field, resolveFilterValue(f, ctx?.envVars));
      }
      const { data, error, status } = await q.select();
      return error
        ? { ok: false, status: status || 400, data: null, errorCode: normalizeHttpStatusToErrorCode(status || 400), errorMessage: error.message, latencyMs: Math.round(performance.now() - start) }
        : { ok: true, status: status || 200, data: (data as Record<string, unknown>[]) ?? [], latencyMs: Math.round(performance.now() - start) };
    }

    let dq = client.from(mutation.table).delete();
    for (const f of mutation.matchFilters) {
      dq = dq.eq(f.field, resolveFilterValue(f, ctx?.envVars));
    }
    const { data, error, status } = await dq.select();
    return error
      ? { ok: false, status: status || 400, data: null, errorCode: normalizeHttpStatusToErrorCode(status || 400), errorMessage: error.message, latencyMs: Math.round(performance.now() - start) }
      : { ok: true, status: status || 200, data: (data as Record<string, unknown>[]) ?? [], latencyMs: Math.round(performance.now() - start) };
  }

  async signInCustomer(
    dataSource: DataSourceDefinition,
    email: string,
    password: string,
  ): Promise<NormalizedOperationResult<CustomerAuthSession>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    if (!email || !password) {
      return {
        ok: false,
        status: 400,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: "Email and password are required.",
        latencyMs: 1,
      };
    }

    if (!env?.baseUrl || isFixtureEndpoint(env.baseUrl)) {
      return {
        ok: true,
        status: 200,
        data: {
          accessToken: `cust_sb_token_${Date.now()}`,
          user: {
            id: "cust_user_01",
            email,
            role: "customer",
            fullName: email.split("@")[0],
            provider: "supabase",
          },
        },
        latencyMs: Math.max(4, Math.round(performance.now() - start)),
      };
    }

    const client = createIsolatedCustomerSupabaseClient(dataSource);
    if (!client) {
      return {
        ok: false,
        status: 401,
        data: null,
        errorCode: "MISSING_CREDENTIALS",
        errorMessage: "Customer Supabase publishable key is required.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    const { data, error } = await client.auth.signInWithPassword({ email, password });
    const latencyMs = Math.round(performance.now() - start);
    if (error || !data.session || !data.user) {
      return {
        ok: false,
        status: 401,
        data: null,
        errorCode: "UNAUTHORIZED",
        errorMessage: error?.message ?? "Invalid customer login credentials.",
        latencyMs,
      };
    }

    return {
      ok: true,
      status: 200,
      data: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        user: {
          id: data.user.id,
          email: data.user.email ?? email,
          role: String(data.user.user_metadata?.role ?? "authenticated"),
          fullName: String(data.user.user_metadata?.full_name ?? ""),
          provider: "supabase",
          metadata: data.user.user_metadata,
        },
      },
      latencyMs,
    };
  }
}
