import { evaluateExpression, type ExpressionContext } from "@/features/integrations/bindings/expressionEngine";
import { FirebaseCustomerAdapter } from "@/features/integrations/providers/firebaseAdapter";
import { executeGraphQLOperation } from "@/features/integrations/providers/graphqlAdapter";
import { executeRestOperation } from "@/features/integrations/providers/restAdapter";
import { SupabaseCustomerAdapter } from "@/features/integrations/providers/supabaseAdapter";
import type {
  ApplicationIntegrations,
  CustomerAuthSession,
  DataSourceDefinition,
  NormalizedOperationResult,
} from "@/features/integrations/types";

interface CacheEntry {
  data: unknown;
  fetchedAt: number;
}

export interface OfflineQueuedMutation {
  id: string;
  mutationId: string;
  payload: Record<string, unknown>;
  queuedAt: string;
}

export class ApplicationDataRuntime {
  private integrations: ApplicationIntegrations;
  private supabaseAdapter = new SupabaseCustomerAdapter();
  private firebaseAdapter = new FirebaseCustomerAdapter();
  private queryCache = new Map<string, CacheEntry>();
  private offlineQueue: OfflineQueuedMutation[] = [];
  private online = true;
  private customerSession: CustomerAuthSession | null = null;
  private listeners = new Set<() => void>();

  constructor(integrations: ApplicationIntegrations) {
    this.integrations = structuredClone(integrations);
  }

  public getIntegrations(): ApplicationIntegrations {
    return this.integrations;
  }

  public updateIntegrations(next: ApplicationIntegrations): void {
    this.integrations = structuredClone(next);
    this.notify();
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public setOnline(online: boolean): void {
    this.online = online;
    this.notify();
  }

  public isOnline(): boolean {
    return this.online;
  }

  public getCustomerSession(): CustomerAuthSession | null {
    return this.customerSession;
  }

  public getOfflineQueue(): OfflineQueuedMutation[] {
    return this.offlineQueue;
  }

  public getAuthExpressionState(): { isAuthenticated: boolean; currentUser: Record<string, unknown> | null } {
    return {
      isAuthenticated: Boolean(this.customerSession),
      currentUser: this.customerSession
        ? {
            id: this.customerSession.user.id,
            email: this.customerSession.user.email,
            role: this.customerSession.user.role,
            fullName: this.customerSession.user.fullName ?? "",
            provider: this.customerSession.user.provider,
          }
        : null,
    };
  }

  private getDataSource(id: string): DataSourceDefinition | undefined {
    return this.integrations.dataSources.find((d) => d.id === id);
  }

  public async testDataSource(
    dataSourceId: string,
  ): Promise<NormalizedOperationResult<{ latencyMs: number; mode: "live" | "fixture"; detail: string }>> {
    const ds = this.getDataSource(dataSourceId);
    if (!ds) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION" as const,
        errorMessage: `Unknown data source "${dataSourceId}".`,
        latencyMs: 1,
      };
    }
    if (ds.provider === "supabase") return this.supabaseAdapter.testConnection(ds);
    if (ds.provider === "firebase") return this.firebaseAdapter.testConnection(ds);
    const restRes = await executeRestOperation(
      ds,
      {
        id: "healthcheck",
        name: "Health Check",
        dataSourceId: ds.id,
        method: "GET",
        path: ds.provider === "graphql" ? "" : "/",
        queryParams: {},
        headers: {},
        authMode: "none",
      },
      { customerAccessToken: this.customerSession?.accessToken },
    );
    return {
      ...restRes,
      data: restRes.ok
        ? {
            latencyMs: restRes.latencyMs,
            mode: ds.environments[ds.activeEnvironment]?.baseUrl?.startsWith("fixture://") ? "fixture" : "live",
            detail: `${ds.provider.toUpperCase()} endpoint reachable (${restRes.status})`,
          }
        : null,
    };
  }

  public async executeQuery(
    queryId: string,
    variables: Record<string, unknown> = {},
    options?: { forceNetwork?: boolean },
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>> {
    const query = this.integrations.queries.find((q) => q.id === queryId);
    if (!query) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: `Query "${queryId}" not found.`,
        latencyMs: 1,
      };
    }

    const ds = this.getDataSource(query.dataSourceId);
    if (!ds) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: `Data source "${query.dataSourceId}" not found.`,
        latencyMs: 1,
      };
    }

    const envCfg = ds.environments[ds.activeEnvironment];
    const cachePolicy = query.cachePolicy ?? envCfg?.cachePolicy ?? "network-first";
    const ttlMs = envCfg?.cacheTtlMs ?? 60_000;
    const cacheKey = `${ds.id}:${ds.activeEnvironment}:${query.id}:${JSON.stringify(variables)}`;
    const cached = this.queryCache.get(cacheKey);
    const cacheFresh = cached && Date.now() - cached.fetchedAt < ttlMs;

    if (!this.online && cached) {
      return {
        ok: true,
        status: 200,
        data: cached.data as Record<string, unknown>[],
        fromCache: true,
        latencyMs: 1,
      };
    }

    if (!options?.forceNetwork && cachePolicy === "cache-first" && cacheFresh) {
      return {
        ok: true,
        status: 200,
        data: cached.data as Record<string, unknown>[],
        fromCache: true,
        latencyMs: 1,
      };
    }

    const envVars: ExpressionContext = {
      variables,
      auth: this.getAuthExpressionState(),
    };

    const adapter = ds.provider === "firebase" ? this.firebaseAdapter : this.supabaseAdapter;
    const res = await adapter.executeQuery(ds, query, {
      envVars,
      tables: this.integrations.tables,
      customerAccessToken: this.customerSession?.accessToken,
    });

    if (res.ok && res.data) {
      this.queryCache.set(cacheKey, { data: res.data, fetchedAt: Date.now() });
    } else if (!res.ok && cachePolicy === "network-first" && cached) {
      return {
        ok: true,
        status: 200,
        data: cached.data as Record<string, unknown>[],
        fromCache: true,
        latencyMs: res.latencyMs,
      };
    }

    return res;
  }

  public async executeMutation(
    mutationId: string,
    payload: Record<string, unknown> = {},
    variables: Record<string, unknown> = {},
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>> {
    const mutation = this.integrations.mutations.find((m) => m.id === mutationId);
    if (!mutation) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: `Mutation "${mutationId}" not found.`,
        latencyMs: 1,
      };
    }

    if (!this.online) {
      if (this.integrations.offlineQueueEnabled) {
        this.offlineQueue.push({
          id: `off_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          mutationId,
          payload,
          queuedAt: new Date().toISOString(),
        });
        this.notify();
        return {
          ok: true,
          status: 202,
          data: [payload],
          queuedOffline: true,
          errorCode: "OFFLINE_QUEUED",
          errorMessage: "Offline: mutation queued for automatic sync when reconnected.",
          latencyMs: 1,
        };
      }
      return {
        ok: false,
        status: 503,
        data: null,
        errorCode: "NETWORK_ERROR",
        errorMessage: "Device is offline.",
        latencyMs: 1,
      };
    }

    const ds = this.getDataSource(mutation.dataSourceId);
    if (!ds) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: `Data source "${mutation.dataSourceId}" not found.`,
        latencyMs: 1,
      };
    }

    const envVars: ExpressionContext = {
      variables,
      auth: this.getAuthExpressionState(),
    };
    const adapter = ds.provider === "firebase" ? this.firebaseAdapter : this.supabaseAdapter;
    const res = await adapter.executeMutation(ds, mutation, payload, {
      envVars,
      tables: this.integrations.tables,
      customerAccessToken: this.customerSession?.accessToken,
    });

    if (res.ok) {
      this.invalidateQueriesForTable(ds.id, mutation.table, mutation.invalidateQueries);
    }
    return res;
  }

  public async syncOfflineQueue(variables: Record<string, unknown> = {}): Promise<{ flushed: number; remaining: number }> {
    if (!this.online || this.offlineQueue.length === 0) {
      return { flushed: 0, remaining: this.offlineQueue.length };
    }
    const pending = [...this.offlineQueue];
    this.offlineQueue = [];
    let flushed = 0;
    for (const item of pending) {
      const res = await this.executeMutation(item.mutationId, item.payload, variables);
      if (res.ok && !res.queuedOffline) flushed++;
      else this.offlineQueue.push(item);
    }
    this.notify();
    return { flushed, remaining: this.offlineQueue.length };
  }

  public async executeRest(operationId: string, variables: Record<string, unknown> = {}) {
    const op = this.integrations.restOperations.find((r) => r.id === operationId);
    if (!op) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION" as const,
        errorMessage: `REST operation "${operationId}" not found.`,
        latencyMs: 1,
      };
    }
    const ds = this.getDataSource(op.dataSourceId);
    if (!ds) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION" as const,
        errorMessage: `REST data source "${op.dataSourceId}" not found.`,
        latencyMs: 1,
      };
    }
    return executeRestOperation(ds, op, {
      envVars: { variables, auth: this.getAuthExpressionState() },
      customerAccessToken: this.customerSession?.accessToken,
    });
  }

  public async executeGraphQL(operationId: string, variables: Record<string, unknown> = {}) {
    const op = this.integrations.graphqlOperations.find((g) => g.id === operationId);
    if (!op) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION" as const,
        errorMessage: `GraphQL operation "${operationId}" not found.`,
        latencyMs: 1,
      };
    }
    const ds = this.getDataSource(op.dataSourceId);
    if (!ds) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "INVALID_CONFIGURATION" as const,
        errorMessage: `GraphQL data source "${op.dataSourceId}" not found.`,
        latencyMs: 1,
      };
    }
    return executeGraphQLOperation(ds, op, {
      envVars: { variables, auth: this.getAuthExpressionState() },
      customerAccessToken: this.customerSession?.accessToken,
    });
  }

  public async signInCustomer(email: string, password: string): Promise<NormalizedOperationResult<CustomerAuthSession>> {
    const authCfg = this.integrations.authConfig;
    if (!authCfg?.enabled) {
      return {
        ok: false,
        status: 400,
        data: null,
        errorCode: "INVALID_CONFIGURATION",
        errorMessage: "Customer application authentication is not enabled.",
        latencyMs: 1,
      };
    }
    const ds = this.getDataSource(authCfg.dataSourceId);
    if (!ds) {
      return {
        ok: false,
        status: 404,
        data: null,
        errorCode: "MISSING_CREDENTIALS",
        errorMessage: "Configured authentication data source does not exist.",
        latencyMs: 1,
      };
    }

    const res =
      authCfg.provider === "firebase"
        ? await this.firebaseAdapter.signInCustomer(ds, email, password)
        : await this.supabaseAdapter.signInCustomer(ds, email, password);

    if (res.ok && res.data) {
      this.customerSession = res.data;
      this.notify();
    }
    return res;
  }

  public signOutCustomer(): void {
    this.customerSession = null;
    this.queryCache.clear();
    this.notify();
  }

  public invalidateQueriesForTable(dataSourceId: string, tableName: string, explicitIds?: string[]): void {
    const affectedQueryIds = new Set(explicitIds ?? []);
    for (const q of this.integrations.queries) {
      if (q.dataSourceId === dataSourceId && q.table === tableName) {
        affectedQueryIds.add(q.id);
      }
    }
    for (const sub of this.integrations.realtimeSubscriptions) {
      if (sub.dataSourceId === dataSourceId && sub.table === tableName) {
        affectedQueryIds.add(sub.targetQueryId);
      }
    }
    for (const key of this.queryCache.keys()) {
      for (const qId of affectedQueryIds) {
        if (key.includes(`:${qId}:`)) {
          this.queryCache.delete(key);
        }
      }
    }
  }

  public resolveBindingValue(
    exprOrTemplate: string,
    ctx: { variables: Record<string, unknown>; queryResults: Record<string, unknown>; currentItem?: Record<string, unknown> },
  ): unknown {
    return evaluateExpression(exprOrTemplate, {
      variables: ctx.variables,
      queries: ctx.queryResults,
      auth: this.getAuthExpressionState(),
      currentItem: ctx.currentItem,
    });
  }
}

export function createShoppingAppIntegrationsPreset(): ApplicationIntegrations {
  const now = new Date().toISOString();
  const dsId = "ds_supabase_shop";
  return {
    offlineQueueEnabled: true,
    dataSources: [
      {
        id: dsId,
        name: "Storefront Supabase",
        provider: "supabase",
        activeEnvironment: "development",
        status: "connected",
        createdAt: now,
        updatedAt: now,
        environments: {
          development: {
            baseUrl: "fixture://demo.supabase.co",
            publishableKey: "sb_publishable_storefront_dev",
            realtimeEnabled: true,
            cachePolicy: "network-first",
            cacheTtlMs: 30000,
          },
          staging: {
            baseUrl: "https://staging-shop.supabase.co",
            publishableKey: "sb_publishable_storefront_staging",
            realtimeEnabled: true,
            cachePolicy: "network-first",
            cacheTtlMs: 30000,
          },
          production: {
            baseUrl: "https://prod-shop.supabase.co",
            publishableKey: "sb_publishable_storefront_prod",
            realtimeEnabled: true,
            cachePolicy: "cache-first",
            cacheTtlMs: 60000,
          },
        },
      },
    ],
    tables: [
      {
        id: "tbl_products",
        dataSourceId: dsId,
        name: "products",
        rlsEnabled: true,
        columns: [
          { name: "id", type: "uuid", primary: true },
          { name: "name", type: "text" },
          { name: "category", type: "text" },
          { name: "price", type: "number" },
          { name: "in_stock", type: "boolean" },
        ],
        sampleRows: [
          { id: "prod_1", name: "LostGit Mechanical Keyboard", category: "Hardware", price: 149, in_stock: true },
          { id: "prod_2", name: "Atelier Ceramic Mug", category: "Accessories", price: 28, in_stock: true },
          { id: "prod_3", name: "Studio Matte Desk Mat", category: "Hardware", price: 45, in_stock: true },
          { id: "prod_4", name: "USB-C Braided Cable", category: "Accessories", price: 19, in_stock: false },
        ],
      },
      {
        id: "tbl_cart_items",
        dataSourceId: dsId,
        name: "cart_items",
        rlsEnabled: true,
        columns: [
          { name: "id", type: "uuid", primary: true },
          { name: "user_id", type: "uuid" },
          { name: "product_id", type: "uuid", referencesTable: "products", referencesColumn: "id" },
          { name: "product_name", type: "text" },
          { name: "quantity", type: "number" },
          { name: "unit_price", type: "number" },
        ],
        sampleRows: [],
      },
      {
        id: "tbl_orders",
        dataSourceId: dsId,
        name: "orders",
        rlsEnabled: true,
        columns: [
          { name: "id", type: "uuid", primary: true },
          { name: "user_id", type: "uuid" },
          { name: "total", type: "number" },
          { name: "status", type: "text" },
        ],
        sampleRows: [],
      },
    ],
    queries: [
      {
        id: "q_products",
        name: "fetchProducts",
        dataSourceId: dsId,
        table: "products",
        columns: ["id", "name", "category", "price", "in_stock"],
        filters: [
          {
            id: "flt_search",
            field: "name",
            operator: "ilike",
            value: "searchQuery",
            valueSource: "variable",
            optional: true,
          },
        ],
        orderBy: { field: "price", direction: "asc" },
        limit: 20,
        realtime: true,
      },
      {
        id: "q_cart",
        name: "fetchCartItems",
        dataSourceId: dsId,
        table: "cart_items",
        columns: ["id", "product_id", "product_name", "quantity", "unit_price"],
        filters: [],
        limit: 50,
        realtime: true,
      },
    ],
    mutations: [
      {
        id: "mut_add_to_cart",
        name: "addToCart",
        dataSourceId: dsId,
        table: "cart_items",
        operation: "insert",
        fieldMappings: {
          user_id: "auth.currentUser.id",
          product_name: "variables.selectedProductName",
          unit_price: "variables.selectedProductPrice",
          quantity: "1",
        },
        matchFilters: [],
        invalidateQueries: ["q_cart"],
      },
      {
        id: "mut_create_order",
        name: "createOrder",
        dataSourceId: dsId,
        table: "orders",
        operation: "insert",
        fieldMappings: {
          user_id: "auth.currentUser.id",
          total: "variables.cartTotal",
          status: "'confirmed'",
        },
        matchFilters: [],
        invalidateQueries: ["q_cart"],
      },
    ],
    restOperations: [],
    graphqlOperations: [],
    storageOperations: [
      {
        id: "st_product_images",
        name: "uploadProductImage",
        dataSourceId: dsId,
        bucket: "product-images",
        operation: "upload",
        maxSizeMb: 5,
        allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"],
        access: "public",
      },
    ],
    realtimeSubscriptions: [
      {
        id: "rt_cart_sync",
        name: "liveCartSync",
        dataSourceId: dsId,
        table: "cart_items",
        events: ["INSERT", "UPDATE", "DELETE"],
        targetQueryId: "q_cart",
      },
    ],
    authConfig: {
      enabled: true,
      dataSourceId: dsId,
      provider: "supabase",
      methods: ["email_password", "magic_link"],
      sessionPersistence: "local",
      roleField: "role",
    },
  };
}
