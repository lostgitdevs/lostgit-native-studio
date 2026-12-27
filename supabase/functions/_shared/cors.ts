const ALLOWED_ORIGINS = new Set([
  "http://localhost:3000",
  "http://localhost:5173",
  "https://builder.lostgit.com",
]);

export function corsHeaders(origin: string | null): Record<string, string> {
  const safeOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://builder.lostgit.com";
  return {
    "Access-Control-Allow-Origin": safeOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
