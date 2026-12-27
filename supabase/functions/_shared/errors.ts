export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function errorResponse(
  code: string,
  message: string,
  status = 400,
  headers: Record<string, string> = {},
) {
  return jsonResponse({ ok: false, code, message }, status, headers);
}
