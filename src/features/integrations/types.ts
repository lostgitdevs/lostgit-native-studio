/**
 * LostGit Native Studio — Phase 08 Visual Backend Integration Domain Types.
 * Strictly separates Customer Application Backends from LostGit Studio Platform Backend (Phase 05).
 */

export type IntegrationProvider = "supabase" | "firebase" | "rest" | "graphql";

export type DataSourceEnvironment = "development" | "staging" | "production";

export type CachePolicy = "network-first" | "cache-first" | "network-only";

export type IntegrationErrorCode =
  | "INVALID_CONFIGURATION"
  | "MISSING_CREDENTIALS"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "SCHEMA_MISMATCH"
  | "SSRF_BLOCKED"
  | "OFFLINE_QUEUED"
  | "WORKFLOW_VALIDATION_ERROR";

export interface EnvironmentEndpointConfig {
  baseUrl: string;
  /** Customer-facing public anon/publishable key only. Confidential keys MUST use credentialReference. */
  publishableKey?: string;
  firebaseApiKey?: string;
  firebaseProjectId?: string;
  /** Non-secret default headers (Content-Type, custom version headers, etc.). */
  headers?: Record<string, string>;
  /** Opaque handle referencing a server-side secret in integration_secret_references. */
  credentialReference?: string;
  realtimeEnabled?: boolean;
  cachePolicy?: CachePolicy;
  cacheTtlMs?: number;
  allowLocalDevHost?: boolean;
}

export interface DataSourceDefinition {
  id: string;
  name: string;
  provider: IntegrationProvider;
  activeEnvironment: DataSourceEnvironment;
  environments: Record<DataSourceEnvironment, EnvironmentEndpointConfig>;
  status: "connected" | "error" | "draft";
  createdAt: string;
  updatedAt: string;
  lastTestedAt?: string;
  lastLatencyMs?: number;
  lastErrorCode?: IntegrationErrorCode;
  lastErrorMessage?: string;
}

export interface CustomerColumnSchema {
  name: string;
  type: "uuid" | "text" | "number" | "boolean" | "timestamp" | "jsonb";
  primary?: boolean;
  nullable?: boolean;
  defaultValue?: string;
  referencesTable?: string;
  referencesColumn?: string;
}

export interface CustomerTableSchema {
  id: string;
  dataSourceId: string;
  name: string;
  rlsEnabled: boolean;
  columns: CustomerColumnSchema[];
  sampleRows?: Record<string, unknown>[];
}

export type QueryFilterOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "contains"
  | "ilike"
  | "in"
  | "is_null";

export interface QueryFilterClause {
  id: string;
  field: string;
  operator: QueryFilterOperator;
  value: string;
  valueSource: "static" | "variable" | "auth" | "input";
  optional?: boolean;
}

export interface QueryDefinition {
  id: string;
  name: string;
  dataSourceId: string;
  table: string;
  columns: string[];
  filters: QueryFilterClause[];
  orderBy?: { field: string; direction: "asc" | "desc" };
  limit?: number;
  offset?: number;
  cachePolicy?: CachePolicy;
  realtime?: boolean;
}

export type MutationOperation = "insert" | "update" | "upsert" | "delete";

export interface MutationDefinition {
  id: string;
  name: string;
  dataSourceId: string;
  table: string;
  operation: MutationOperation;
  fieldMappings: Record<string, string>;
  matchFilters: QueryFilterClause[];
  invalidateQueries?: string[];
}

export type RestHttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RestOperationDefinition {
  id: string;
  name: string;
  dataSourceId: string;
  method: RestHttpMethod;
  path: string;
  queryParams: Record<string, string>;
  headers: Record<string, string>;
  bodyTemplate?: string;
  authMode: "none" | "bearer_customer" | "server_broker";
  responsePath?: string;
  cachePolicy?: CachePolicy;
}

export interface GraphQLOperationDefinition {
  id: string;
  name: string;
  dataSourceId: string;
  operationType: "query" | "mutation";
  endpointPath?: string;
  document: string;
  variablesTemplate: Record<string, string>;
  responsePath?: string;
}

export type CustomerAuthMethod = "email_password" | "magic_link" | "oauth_google" | "oauth_github";

export interface AuthFlowConfig {
  enabled: boolean;
  dataSourceId: string;
  provider: "supabase" | "firebase";
  methods: CustomerAuthMethod[];
  loginScreenId?: string;
  authenticatedHomeScreenId?: string;
  sessionPersistence: "local" | "memory";
  roleField?: string;
}

export interface StorageOperationConfig {
  id: string;
  name: string;
  dataSourceId: string;
  bucket: string;
  operation: "upload" | "signed_url" | "delete";
  maxSizeMb: number;
  allowedMimeTypes: string[];
  access: "private" | "public";
}

export interface RealtimeSubscriptionConfig {
  id: string;
  name: string;
  dataSourceId: string;
  table: string;
  events: ("INSERT" | "UPDATE" | "DELETE")[];
  filter?: string;
  targetQueryId: string;
}

export interface ApplicationIntegrations {
  dataSources: DataSourceDefinition[];
  tables: CustomerTableSchema[];
  queries: QueryDefinition[];
  mutations: MutationDefinition[];
  restOperations: RestOperationDefinition[];
  graphqlOperations: GraphQLOperationDefinition[];
  storageOperations: StorageOperationConfig[];
  realtimeSubscriptions: RealtimeSubscriptionConfig[];
  authConfig: AuthFlowConfig | null;
  offlineQueueEnabled: boolean;
}

export interface CustomerSessionUser {
  id: string;
  email: string;
  role: string;
  fullName?: string;
  provider: "supabase" | "firebase";
  metadata?: Record<string, unknown>;
}

export interface CustomerAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  user: CustomerSessionUser;
}

export interface NormalizedOperationResult<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  errorCode?: IntegrationErrorCode;
  errorMessage?: string;
  fromCache?: boolean;
  queuedOffline?: boolean;
  latencyMs: number;
  headers?: Record<string, string>;
}

export interface IntegrationDiagnostic {
  id: string;
  severity: "error" | "warning" | "info";
  code: IntegrationErrorCode | "SECURITY_WARNING" | "UNBOUND_QUERY";
  targetType: "dataSource" | "query" | "rest" | "graphql" | "binding" | "auth" | "workflow";
  targetId: string;
  targetName: string;
  message: string;
  remediation: string;
}
