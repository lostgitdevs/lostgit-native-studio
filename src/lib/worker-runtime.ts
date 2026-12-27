export function isStudioWorker() {
  return process.env.STUDIO_RUNTIME === "cloudflare" ||
    globalThis.navigator?.userAgent === "Cloudflare-Workers";
}

// Local simulators depend on process memory, unverified identities or native tools.
export function unavailableOnWorker() {
  return Response.json(
    { ok: false, code: "SERVICE_UNAVAILABLE", error: "This service is unavailable on this deployment." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
