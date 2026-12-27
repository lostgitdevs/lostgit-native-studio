import assert from "node:assert/strict";
import { unstable_dev } from "wrangler";

const worker = await unstable_dev(".open-next/worker.js", {
  config: "wrangler.jsonc",
  local: true,
  port: 0,
  experimental: { disableExperimentalWarning: true },
});
try {
  for (const path of ["/", "/templates", "/studio/smoke/design"]) {
    const response = await worker.fetch(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, /<html/i);
    const asset = html.match(/src="(\/_next\/static\/[^"]+\.js)"/)?.[1];
    assert.ok(asset, path);
    const script = await worker.fetch(asset);
    assert.equal(script.status, 200, asset);
    assert.match(script.headers.get("content-type") ?? "", /javascript/);
    await script.arrayBuffer();
    console.log("Passed", path, asset);
  }
  const health = await worker.fetch("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, runtime: "cloudflare", scope: "liveness" });
  for (const [route, methods] of Object.entries({
    "admin/billing": ["GET", "POST"],
    "billing/checkout": ["GET", "POST"],
    "billing/subscription": ["PATCH"],
    "billing/webhooks/stripe": ["POST"],
    "billing/webhooks/razorpay": ["POST"],
    builds: ["GET", "POST"],
    "builds/sample": ["GET", "PATCH"],
    "builds/sample/download": ["GET", "POST"],
    collaboration: ["GET", "POST"],
    contact: ["POST"],
    "integrations/broker": ["POST"],
  })) {
    for (const method of methods) {
      const result = await worker.fetch("/api/" + route, { method });
      assert.equal(result.status, 503, method + " " + route);
      assert.equal((await result.json()).code, "SERVICE_UNAVAILABLE");
    }
  }
  console.log("Worker liveness and restricted routes passed");
} finally {
  await worker.stop();
}
