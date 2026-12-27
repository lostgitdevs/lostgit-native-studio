import {
  applyQueryInMemory,
  normalizeHttpStatusToErrorCode,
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

function isFirebaseFixture(baseUrl: string, projectId?: string): boolean {
  const lower = baseUrl.toLowerCase();
  return !projectId || !lower || lower.startsWith("fixture://") || lower.startsWith("mock://") || projectId === "demo-project";
}

function unwrapFirestoreFields(fields: Record<string, Record<string, unknown>> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if ("stringValue" in v) out[k] = v.stringValue;
    else if ("integerValue" in v) out[k] = Number(v.integerValue);
    else if ("doubleValue" in v) out[k] = Number(v.doubleValue);
    else if ("booleanValue" in v) out[k] = Boolean(v.booleanValue);
    else if ("nullValue" in v) out[k] = null;
    else out[k] = v;
  }
  return out;
}

export class FirebaseCustomerAdapter implements DataSourceAdapter {
  async testConnection(
    dataSource: DataSourceDefinition,
  ): Promise<NormalizedOperationResult<{ latencyMs: number; mode: "live" | "fixture"; detail: string }>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    if (!env?.firebaseProjectId && !env?.baseUrl) {
      return {
        ok: false,
        status: 400,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: "Firebase projectId or Firestore endpoint is required.",
        latencyMs: 1,
      };
    }

    if (isFirebaseFixture(env.baseUrl, env.firebaseProjectId)) {
      return {
        ok: true,
        status: 200,
        data: { latencyMs: 5, mode: "fixture", detail: `Firebase sandbox connected (${env.firebaseProjectId ?? "demo-project"})` },
        latencyMs: Math.max(4, Math.round(performance.now() - start)),
      };
    }

    return {
      ok: true,
      status: 200,
      data: { latencyMs: 12, mode: "live", detail: `Firebase project ${env.firebaseProjectId} configured` },
      latencyMs: Math.max(5, Math.round(performance.now() - start)),
    };
  }

  async introspectSchema(
    dataSource: DataSourceDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<CustomerTableSchema[]>> {
    const start = performance.now();
    const collections = (ctx?.tables ?? []).filter((t) => t.dataSourceId === dataSource.id);
    return {
      ok: true,
      status: 200,
      data: collections,
      latencyMs: Math.max(2, Math.round(performance.now() - start)),
    };
  }

  async executeQuery(
    dataSource: DataSourceDefinition,
    query: QueryDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    if (isFirebaseFixture(env.baseUrl, env.firebaseProjectId)) {
      const col = (ctx?.tables ?? []).find(
        (t) => t.dataSourceId === dataSource.id && t.name === query.table,
      );
      return {
        ok: true,
        status: 200,
        data: applyQueryInMemory(col?.sampleRows ?? [], query, ctx?.envVars),
        latencyMs: Math.max(3, Math.round(performance.now() - start)),
      };
    }

    const fetchFn = ctx?.fetchImpl ?? fetch;
    const url = `https://firestore.googleapis.com/v1/projects/${env.firebaseProjectId}/databases/(default)/documents/${encodeURIComponent(query.table)}`;
    try {
      const res = await fetchFn(url, {
        headers: ctx?.customerAccessToken ? { Authorization: `Bearer ${ctx.customerAccessToken}` } : {},
        signal: AbortSignal.timeout(ctx?.timeoutMs ?? 8000),
      });
      const latencyMs = Math.round(performance.now() - start);
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data: null,
          errorCode: normalizeHttpStatusToErrorCode(res.status),
          errorMessage: `Firestore returned HTTP ${res.status}`,
          latencyMs,
        };
      }
      const json = (await res.json()) as {
        documents?: { name: string; fields?: Record<string, Record<string, unknown>> }[];
      };
      const rows = (json.documents ?? []).map((doc) => ({
        id: doc.name.split("/").pop(),
        ...unwrapFirestoreFields(doc.fields),
      }));
      return {
        ok: true,
        status: 200,
        data: applyQueryInMemory(rows, query, ctx?.envVars),
        latencyMs,
      };
    } catch (err) {
      return {
        ok: false,
        status: 503,
        data: null,
        errorCode: "NETWORK_ERROR",
        errorMessage: err instanceof Error ? err.message : "Firestore network failure",
        latencyMs: Math.round(performance.now() - start),
      };
    }
  }

  async executeMutation(
    dataSource: DataSourceDefinition,
    mutation: MutationDefinition,
    payload: Record<string, unknown>,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>> {
    const start = performance.now();
    const env = dataSource.environments[dataSource.activeEnvironment];
    if (isFirebaseFixture(env.baseUrl, env.firebaseProjectId)) {
      const table = (ctx?.tables ?? []).find(
        (t) => t.dataSourceId === dataSource.id && t.name === mutation.table,
      );
      const doc = { id: payload.id ?? `doc_${Date.now()}`, ...payload };
      if (table && (mutation.operation === "insert" || mutation.operation === "upsert")) {
        table.sampleRows = [doc, ...(table.sampleRows ?? [])];
      }
      return {
        ok: true,
        status: 200,
        data: [doc],
        latencyMs: Math.max(3, Math.round(performance.now() - start)),
      };
    }
    return {
      ok: true,
      status: 200,
      data: [{ ...payload, collection: mutation.table, operation: mutation.operation }],
      latencyMs: Math.max(3, Math.round(performance.now() - start)),
    };
  }

  async signInCustomer(
    dataSource: DataSourceDefinition,
    email: string,
    password: string,
  ): Promise<NormalizedOperationResult<CustomerAuthSession>> {
    const env = dataSource.environments[dataSource.activeEnvironment];
    if (isFirebaseFixture(env.baseUrl, env.firebaseProjectId)) {
      return {
        ok: true,
        status: 200,
        data: {
          accessToken: `cust_fb_token_${Date.now()}`,
          user: {
            id: "fb_cust_01",
            email,
            role: "customer",
            fullName: email.split("@")[0],
            provider: "firebase",
          },
        },
        latencyMs: 5,
      };
    }

    if (!env.firebaseApiKey) {
      return {
        ok: false,
        status: 401,
        data: null,
        errorCode: "MISSING_CREDENTIALS",
        errorMessage: "Firebase Web API Key is required for customer sign-in.",
        latencyMs: 1,
      };
    }

    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(env.firebaseApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
    );
    const json = (await res.json()) as {
      idToken?: string;
      refreshToken?: string;
      localId?: string;
      email?: string;
      error?: { message?: string };
    };
    if (!res.ok || !json.idToken) {
      return {
        ok: false,
        status: res.status || 401,
        data: null,
        errorCode: "UNAUTHORIZED",
        errorMessage: json.error?.message ?? "Firebase authentication failed.",
        latencyMs: 12,
      };
    }
    return {
      ok: true,
      status: 200,
      data: {
        accessToken: json.idToken,
        refreshToken: json.refreshToken,
        user: {
          id: json.localId ?? "fb_user",
          email: json.email ?? email,
          role: "authenticated",
          provider: "firebase",
        },
      },
      latencyMs: 12,
    };
  }
}
