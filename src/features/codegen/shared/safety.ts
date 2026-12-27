const KOTLIN_KEYWORDS = new Set([
  "as", "break", "class", "continue", "do", "else", "false", "for", "fun", "if", "in",
  "interface", "is", "null", "object", "package", "return", "super", "this", "throw",
  "true", "try", "typealias", "typeof", "val", "var", "when", "while", "by", "import",
]);

const SWIFT_KEYWORDS = new Set([
  "associatedtype", "class", "deinit", "enum", "extension", "fileprivate", "func", "import",
  "init", "inout", "internal", "let", "open", "operator", "private", "protocol", "public",
  "rethrows", "static", "struct", "subscript", "typealias", "var", "break", "case",
  "continue", "default", "defer", "do", "else", "fallthrough", "for", "guard", "if", "in",
  "repeat", "return", "switch", "where", "while", "as", "Any", "catch", "false", "is",
  "nil", "super", "self", "Self", "throw", "throws", "true", "try",
]);

export function toPascalCase(input: string, fallback = "Item"): string {
  const words = input.replace(/[^a-zA-Z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  let joined = words.map((w) => (w[0]?.toUpperCase() ?? "") + w.slice(1)).join("");
  if (/^[0-9]/.test(joined)) joined = `${fallback}${joined}`;
  return joined;
}

export function toCamelCase(input: string, fallback = "value"): string {
  const p = toPascalCase(input, toPascalCase(fallback));
  const camel = (p[0]?.toLowerCase() ?? "") + p.slice(1);
  if (KOTLIN_KEYWORDS.has(camel) || SWIFT_KEYWORDS.has(camel)) {
    return `${camel}Prop`;
  }
  return camel;
}

export function toSnakeCase(input: string, fallback = "route"): string {
  const s = input
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  const base = s || fallback;
  return /^[0-9]/.test(base) ? `${fallback}_${base}` : base;
}

export function sanitizePackageName(raw: string): { value: string; valid: boolean } {
  const trimmed = raw.trim().toLowerCase();
  const valid = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(trimmed);
  if (valid) return { value: trimmed, valid: true };
  const cleaned = trimmed
    .split(".")
    .map((seg) => seg.replace(/[^a-z0-9_]/g, ""))
    .filter(Boolean)
    .join(".");
  return {
    value: cleaned.includes(".") ? cleaned : "com.lostgit.generated",
    valid: false,
  };
}

export function sanitizeBundleId(raw: string): { value: string; valid: boolean } {
  const trimmed = raw.trim();
  const valid = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(trimmed);
  if (valid) return { value: trimmed, valid: true };
  return { value: "com.lostgit.generated", valid: false };
}

export function sanitizeArchivePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\.\.\//g, "");
}

export function escapeKotlinString(value: string | undefined): string {
  return (value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\$/g, "\\$")
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n");
}

export function escapeSwiftString(value: string | undefined): string {
  return (value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n");
}

export function escapeXml(value: string | undefined): string {
  return (value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function normalizeHex(hex: string | undefined, fallback = "#8B5CF6"): string {
  const raw = (hex ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toUpperCase();
  }
  return fallback.toUpperCase();
}
