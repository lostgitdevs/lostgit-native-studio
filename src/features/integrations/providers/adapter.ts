import { evaluateExpression, type ExpressionContext } from "@/features/integrations/bindings/expressionEngine";
import type {
  CustomerTableSchema,
  DataSourceDefinition,
  IntegrationErrorCode,
  MutationDefinition,
  NormalizedOperationResult,
  QueryDefinition,
  QueryFilterClause,
} from "@/features/integrations/types";

export interface AdapterExecutionContext {
  envVars?: ExpressionContext;
  tables?: CustomerTableSchema[];
  customerAccessToken?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface DataSourceAdapter {
  testConnection(
    dataSource: DataSourceDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<{ latencyMs: number; mode: "live" | "fixture"; detail: string }>>;

  introspectSchema(
    dataSource: DataSourceDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<CustomerTableSchema[]>>;

  executeQuery(
    dataSource: DataSourceDefinition,
    query: QueryDefinition,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>>;

  executeMutation(
    dataSource: DataSourceDefinition,
    mutation: MutationDefinition,
    payload: Record<string, unknown>,
    ctx?: AdapterExecutionContext,
  ): Promise<NormalizedOperationResult<Record<string, unknown>[]>>;
}

export function normalizeHttpStatusToErrorCode(status: number): IntegrationErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 408 || status === 504) return "TIMEOUT";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 400 && status < 500) return "SCHEMA_MISMATCH";
  return "SERVER_ERROR";
}

export function resolveFilterValue(filter: QueryFilterClause, envVars?: ExpressionContext): unknown {
  if (!envVars || filter.valueSource === "static") return filter.value;
  if (filter.valueSource === "variable") {
    return evaluateExpression(`variables.${filter.value}`, envVars);
  }
  if (filter.valueSource === "auth") {
    return evaluateExpression(`auth.currentUser.${filter.value}`, envVars);
  }
  if (filter.valueSource === "input") {
    return evaluateExpression(`inputs.${filter.value}`, envVars) ?? evaluateExpression(`variables.${filter.value}`, envVars);
  }
  return filter.value;
}

export function matchesFilterClause(
  row: Record<string, unknown>,
  clause: QueryFilterClause,
  envVars?: ExpressionContext,
): boolean {
  const target = resolveFilterValue(clause, envVars);
  if (clause.optional && (target === undefined || target === null || target === "")) {
    return true;
  }
  const actual = row[clause.field];
  switch (clause.operator) {
    case "eq":
      return String(actual ?? "") === String(target ?? "");
    case "neq":
      return String(actual ?? "") !== String(target ?? "");
    case "gt":
      return Number(actual) > Number(target);
    case "gte":
      return Number(actual) >= Number(target);
    case "lt":
      return Number(actual) < Number(target);
    case "lte":
      return Number(actual) <= Number(target);
    case "contains":
    case "ilike": {
      const needle = String(target ?? "").replace(/%/g, "").toLowerCase();
      return String(actual ?? "").toLowerCase().includes(needle);
    }
    case "in": {
      const list = Array.isArray(target)
        ? target.map(String)
        : String(target ?? "").split(",").map((s) => s.trim());
      return list.includes(String(actual ?? ""));
    }
    case "is_null":
      return actual === null || actual === undefined || actual === "";
    default:
      return true;
  }
}

export function applyQueryInMemory(
  rows: Record<string, unknown>[],
  query: QueryDefinition,
  envVars?: ExpressionContext,
): Record<string, unknown>[] {
  let result = rows.filter((row) =>
    query.filters.every((clause) => matchesFilterClause(row, clause, envVars)),
  );

  if (query.orderBy?.field) {
    const { field, direction } = query.orderBy;
    result = [...result].sort((a, b) => {
      const av = a[field];
      const bv = b[field];
      if (typeof av === "number" && typeof bv === "number") {
        return direction === "asc" ? av - bv : bv - av;
      }
      const cmp = String(av ?? "").localeCompare(String(bv ?? ""));
      return direction === "asc" ? cmp : -cmp;
    });
  }

  const offset = Math.max(0, query.offset ?? 0);
  const limit = query.limit && query.limit > 0 ? query.limit : result.length;
  result = result.slice(offset, offset + limit);

  if (query.columns.length > 0 && !query.columns.includes("*")) {
    result = result.map((row) => {
      const picked: Record<string, unknown> = {};
      for (const col of query.columns) {
        if (Object.prototype.hasOwnProperty.call(row, col)) {
          picked[col] = row[col];
        }
      }
      return picked;
    });
  }

  return result;
}
