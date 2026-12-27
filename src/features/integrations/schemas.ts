import { z } from "zod";
import type { ApplicationIntegrations } from "@/features/integrations/types";

export const EnvironmentEndpointConfigZod = z.object({
  baseUrl: z.string(),
  publishableKey: z.string().optional(),
  firebaseApiKey: z.string().optional(),
  firebaseProjectId: z.string().optional(),
  headers: z.record(z.string(), z.string()).optional(),
  credentialReference: z.string().optional(),
  realtimeEnabled: z.boolean().optional(),
  cachePolicy: z.enum(["network-first", "cache-first", "network-only"]).optional(),
  cacheTtlMs: z.number().optional(),
  allowLocalDevHost: z.boolean().optional(),
});

export const DataSourceDefinitionZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  provider: z.enum(["supabase", "firebase", "rest", "graphql"]),
  activeEnvironment: z.enum(["development", "staging", "production"]),
  environments: z.object({
    development: EnvironmentEndpointConfigZod,
    staging: EnvironmentEndpointConfigZod,
    production: EnvironmentEndpointConfigZod,
  }),
  status: z.enum(["connected", "error", "draft"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastTestedAt: z.string().optional(),
  lastLatencyMs: z.number().optional(),
  lastErrorCode: z.string().optional(),
  lastErrorMessage: z.string().optional(),
});

export const CustomerColumnSchemaZod = z.object({
  name: z.string().min(1),
  type: z.enum(["uuid", "text", "number", "boolean", "timestamp", "jsonb"]),
  primary: z.boolean().optional(),
  nullable: z.boolean().optional(),
  defaultValue: z.string().optional(),
  referencesTable: z.string().optional(),
  referencesColumn: z.string().optional(),
});

export const CustomerTableSchemaZod = z.object({
  id: z.string().min(1),
  dataSourceId: z.string().min(1),
  name: z.string().min(1),
  rlsEnabled: z.boolean(),
  columns: z.array(CustomerColumnSchemaZod),
  sampleRows: z.array(z.record(z.string(), z.unknown())).optional(),
});

export const QueryFilterClauseZod = z.object({
  id: z.string().min(1),
  field: z.string().min(1),
  operator: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "contains", "ilike", "in", "is_null"]),
  value: z.string(),
  valueSource: z.enum(["static", "variable", "auth", "input"]),
  optional: z.boolean().optional(),
});

export const QueryDefinitionZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  dataSourceId: z.string().min(1),
  table: z.string().min(1),
  columns: z.array(z.string()),
  filters: z.array(QueryFilterClauseZod),
  orderBy: z.object({ field: z.string(), direction: z.enum(["asc", "desc"]) }).optional(),
  limit: z.number().optional(),
  offset: z.number().optional(),
  cachePolicy: z.enum(["network-first", "cache-first", "network-only"]).optional(),
  realtime: z.boolean().optional(),
});

export const MutationDefinitionZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  dataSourceId: z.string().min(1),
  table: z.string().min(1),
  operation: z.enum(["insert", "update", "upsert", "delete"]),
  fieldMappings: z.record(z.string(), z.string()),
  matchFilters: z.array(QueryFilterClauseZod),
  invalidateQueries: z.array(z.string()).optional(),
});

export const RestOperationDefinitionZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  dataSourceId: z.string().min(1),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  path: z.string().min(1),
  queryParams: z.record(z.string(), z.string()),
  headers: z.record(z.string(), z.string()),
  bodyTemplate: z.string().optional(),
  authMode: z.enum(["none", "bearer_customer", "server_broker"]),
  responsePath: z.string().optional(),
  cachePolicy: z.enum(["network-first", "cache-first", "network-only"]).optional(),
});

export const GraphQLOperationDefinitionZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  dataSourceId: z.string().min(1),
  operationType: z.enum(["query", "mutation"]),
  endpointPath: z.string().optional(),
  document: z.string().min(1),
  variablesTemplate: z.record(z.string(), z.string()),
  responsePath: z.string().optional(),
});

export const AuthFlowConfigZod = z.object({
  enabled: z.boolean(),
  dataSourceId: z.string().min(1),
  provider: z.enum(["supabase", "firebase"]),
  methods: z.array(z.enum(["email_password", "magic_link", "oauth_google", "oauth_github"])),
  loginScreenId: z.string().optional(),
  authenticatedHomeScreenId: z.string().optional(),
  sessionPersistence: z.enum(["local", "memory"]),
  roleField: z.string().optional(),
});

export const StorageOperationConfigZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  dataSourceId: z.string().min(1),
  bucket: z.string().min(1),
  operation: z.enum(["upload", "signed_url", "delete"]),
  maxSizeMb: z.number(),
  allowedMimeTypes: z.array(z.string()),
  access: z.enum(["private", "public"]),
});

export const RealtimeSubscriptionConfigZod = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  dataSourceId: z.string().min(1),
  table: z.string().min(1),
  events: z.array(z.enum(["INSERT", "UPDATE", "DELETE"])),
  filter: z.string().optional(),
  targetQueryId: z.string().min(1),
});

export const ApplicationIntegrationsZod = z.object({
  dataSources: z.array(DataSourceDefinitionZod).default([]),
  tables: z.array(CustomerTableSchemaZod).default([]),
  queries: z.array(QueryDefinitionZod).default([]),
  mutations: z.array(MutationDefinitionZod).default([]),
  restOperations: z.array(RestOperationDefinitionZod).default([]),
  graphqlOperations: z.array(GraphQLOperationDefinitionZod).default([]),
  storageOperations: z.array(StorageOperationConfigZod).default([]),
  realtimeSubscriptions: z.array(RealtimeSubscriptionConfigZod).default([]),
  authConfig: AuthFlowConfigZod.nullable().default(null),
  offlineQueueEnabled: z.boolean().default(true),
});

export function createEmptyApplicationIntegrations(): ApplicationIntegrations {
  return {
    dataSources: [],
    tables: [],
    queries: [],
    mutations: [],
    restOperations: [],
    graphqlOperations: [],
    storageOperations: [],
    realtimeSubscriptions: [],
    authConfig: null,
    offlineQueueEnabled: true,
  };
}
