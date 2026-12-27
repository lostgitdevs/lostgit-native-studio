/**
 * Safe expression parser & data transformation evaluator (zero eval / zero new Function).
 * Supports path lookups (queries.products.items, currentItem.price, auth.currentUser.email, variables.search),
 * template interpolation ("Total: {{expr}}"), comparisons, ternary expressions, and deterministic pipes.
 */

export interface ExpressionContext {
  variables?: Record<string, unknown>;
  queries?: Record<string, unknown>;
  apis?: Record<string, unknown>;
  auth?: {
    isAuthenticated: boolean;
    currentUser: Record<string, unknown> | null;
  };
  currentItem?: Record<string, unknown> | unknown;
  itemIndex?: number;
  inputs?: Record<string, unknown>;
}

const DISALLOWED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function resolvePath(ctx: ExpressionContext, path: string): unknown {
  const trimmed = path.trim();
  if (!trimmed) return undefined;

  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null") return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);

  const parts = trimmed.split(".").filter(Boolean);
  if (parts.length === 0) return undefined;

  let current: unknown = ctx;
  const first = parts[0]!;
  if (
    first !== "variables" &&
    first !== "queries" &&
    first !== "apis" &&
    first !== "auth" &&
    first !== "currentItem" &&
    first !== "itemIndex" &&
    first !== "inputs"
  ) {
    // Allow shorthand variable lookup like "cartCount"
    if (ctx.variables && Object.prototype.hasOwnProperty.call(ctx.variables, first)) {
      current = ctx.variables;
    } else if (
      ctx.currentItem &&
      typeof ctx.currentItem === "object" &&
      Object.prototype.hasOwnProperty.call(ctx.currentItem, first)
    ) {
      current = ctx.currentItem;
    }
  }

  for (const part of parts) {
    if (DISALLOWED_KEYS.has(part) || current === null || current === undefined) {
      return undefined;
    }
    if (Array.isArray(current)) {
      if (part === "length" || part === "count") {
        current = current.length;
      } else {
        const idx = Number(part);
        current = Number.isInteger(idx) && idx >= 0 && idx < current.length ? current[idx] : undefined;
      }
      continue;
    }
    if (typeof current === "object") {
      current = Object.prototype.hasOwnProperty.call(current, part)
        ? (current as Record<string, unknown>)[part]
        : undefined;
    } else {
      return undefined;
    }
  }
  return current;
}

export function applyPipeTransform(value: unknown, pipeExpr: string): unknown {
  const colonIdx = pipeExpr.indexOf(":");
  const name = (colonIdx === -1 ? pipeExpr : pipeExpr.slice(0, colonIdx)).trim().toLowerCase();
  const arg = colonIdx === -1 ? "" : pipeExpr.slice(colonIdx + 1).trim();

  switch (name) {
    case "uppercase":
      return value == null ? "" : String(value).toUpperCase();
    case "lowercase":
      return value == null ? "" : String(value).toLowerCase();
    case "trim":
      return value == null ? "" : String(value).trim();
    case "capitalize": {
      const str = value == null ? "" : String(value);
      return str.length ? str.charAt(0).toUpperCase() + str.slice(1) : "";
    }
    case "truncate": {
      const maxLen = Math.max(1, Number(arg) || 24);
      const str = value == null ? "" : String(value);
      return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
    }
    case "currency": {
      const num = Number(value);
      if (!Number.isFinite(num)) return String(value ?? "");
      const code = (arg || "USD").toUpperCase();
      try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(num);
      } catch {
        return `${code} ${num.toFixed(2)}`;
      }
    }
    case "fixed": {
      const num = Number(value);
      const digits = Math.min(6, Math.max(0, Number(arg) || 2));
      return Number.isFinite(num) ? num.toFixed(digits) : String(value ?? "");
    }
    case "round": {
      const num = Number(value);
      return Number.isFinite(num) ? Math.round(num) : value;
    }
    case "number": {
      const num = Number(value);
      return Number.isFinite(num) ? num : 0;
    }
    case "dateshort":
    case "date_short": {
      const d = value ? new Date(String(value)) : null;
      return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
    }
    case "dateiso":
    case "date_iso": {
      const d = value ? new Date(String(value)) : null;
      return d && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
    }
    case "count":
      return Array.isArray(value) ? value.length : typeof value === "string" ? value.length : 0;
    case "first":
      return Array.isArray(value) ? value[0] : value;
    case "join":
      return Array.isArray(value) ? value.join(arg || ", ") : String(value ?? "");
    case "filterempty":
      return Array.isArray(value) ? value.filter((item) => item !== null && item !== undefined && item !== "") : [];
    case "default":
      return value === null || value === undefined || value === "" ? arg : value;
    default:
      return value;
  }
}

function splitTopLevelPipes(expr: string): string[] {
  const segments: string[] = [];
  let buf = "";
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]!;
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      buf += ch;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      buf += ch;
    } else if (ch === "|" && !inSingle && !inDouble && expr[i + 1] !== "|" && expr[i - 1] !== "|") {
      segments.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) segments.push(buf.trim());
  return segments;
}

export function isTruthy(val: unknown): boolean {
  if (Array.isArray(val)) return val.length > 0;
  if (val === null || val === undefined || val === false || val === 0 || val === "" || val === "false" || val === "0") {
    return false;
  }
  return true;
}

export function evaluateAtomicExpression(expr: string, ctx: ExpressionContext): unknown {
  const trimmed = expr.trim();
  if (!trimmed) return "";

  // Ternary: cond ? whenTrue : whenFalse
  const qIdx = trimmed.indexOf("?");
  if (qIdx > 0) {
    const cIdx = trimmed.indexOf(":", qIdx + 1);
    if (cIdx > qIdx) {
      const cond = trimmed.slice(0, qIdx).trim();
      const whenTrue = trimmed.slice(qIdx + 1, cIdx).trim();
      const whenFalse = trimmed.slice(cIdx + 1).trim();
      return isTruthy(evaluateAtomicExpression(cond, ctx))
        ? evaluateAtomicExpression(whenTrue, ctx)
        : evaluateAtomicExpression(whenFalse, ctx);
    }
  }

  // Logical OR / AND
  if (trimmed.includes("||")) {
    const parts = trimmed.split("||");
    return parts.some((p) => isTruthy(evaluateAtomicExpression(p, ctx)));
  }
  if (trimmed.includes("&&")) {
    const parts = trimmed.split("&&");
    return parts.every((p) => isTruthy(evaluateAtomicExpression(p, ctx)));
  }

  // Negation
  if (trimmed.startsWith("!")) {
    return !isTruthy(evaluateAtomicExpression(trimmed.slice(1), ctx));
  }

  // Comparisons
  const compMatch = trimmed.match(/^(.+?)\s*(===|!==|==|!=|>=|<=|>|<)\s*(.+)$/);
  if (compMatch) {
    const left = evaluateAtomicExpression(compMatch[1]!, ctx);
    const op = compMatch[2]!;
    const right = evaluateAtomicExpression(compMatch[3]!, ctx);
    switch (op) {
      case "==":
      case "===":
        return String(left) === String(right);
      case "!=":
      case "!==":
        return String(left) !== String(right);
      case ">":
        return Number(left) > Number(right);
      case "<":
        return Number(left) < Number(right);
      case ">=":
        return Number(left) >= Number(right);
      case "<=":
        return Number(left) <= Number(right);
    }
  }

  // Simple arithmetic (+, -, *)
  const mathMatch = trimmed.match(/^([a-zA-Z0-9_.]+)\s*([+\-*])\s*([a-zA-Z0-9_.]+)$/);
  if (mathMatch) {
    const l = resolvePath(ctx, mathMatch[1]!);
    const r = resolvePath(ctx, mathMatch[3]!);
    const ln = Number(l);
    const rn = Number(r);
    if (mathMatch[2] === "+" && (!Number.isFinite(ln) || !Number.isFinite(rn))) {
      return `${l ?? ""}${r ?? ""}`;
    }
    if (Number.isFinite(ln) && Number.isFinite(rn)) {
      if (mathMatch[2] === "+") return ln + rn;
      if (mathMatch[2] === "-") return ln - rn;
      if (mathMatch[2] === "*") return ln * rn;
    }
  }

  // Pipe transformations: expr | pipeA | pipeB
  const piped = splitTopLevelPipes(trimmed);
  let val = resolvePath(ctx, piped[0] ?? "");
  for (let i = 1; i < piped.length; i++) {
    val = applyPipeTransform(val, piped[i]!);
  }
  return val;
}

export function evaluateExpression(templateOrExpr: string, ctx: ExpressionContext): unknown {
  if (!templateOrExpr) return "";
  if (templateOrExpr.includes("{{") && templateOrExpr.includes("}}")) {
    const exactMatch = templateOrExpr.trim().match(/^\{\{([\s\S]+)\}\}$/);
    if (exactMatch && templateOrExpr.trim().indexOf("{{", 2) === -1) {
      return evaluateAtomicExpression(exactMatch[1]!, ctx);
    }
    return templateOrExpr.replace(/\{\{([\s\S]*?)\}\}/g, (_full, inner: string) => {
      const result = evaluateAtomicExpression(inner, ctx);
      return result === null || result === undefined ? "" : String(result);
    });
  }
  return evaluateAtomicExpression(templateOrExpr, ctx);
}
