import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import nextConfig from "../../next.config";
import { GET as adminBillingGet } from "@/app/api/admin/billing/route";
import { POST as checkoutPost } from "@/app/api/billing/checkout/route";
import { POST as razorpayWebhookPost } from "@/app/api/billing/webhooks/razorpay/route";
import { GET as downloadArtifactGet, POST as createShareLinkPost } from "@/app/api/builds/[buildId]/download/route";
import { POST as contactPost } from "@/app/api/contact/route";
import { GET as healthGet } from "@/app/api/health/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { blankApp } from "@/data/apps";
import {
  buildDeterministicProposal,
  generateApplicationPlan,
} from "@/features/ai/agents/plannerAndGenerator";
import { buildAIContext } from "@/features/ai/engine/contextSerializer";
import { applyOperationsToClone } from "@/features/ai/engine/proposalApplier";
import { signTestWebhookPayload } from "@/features/billing/providers/billingProvider";
import { sharedBuildOrchestrator } from "@/features/builds/orchestrator/buildQueue";
import { createImmutableBuildSnapshot } from "@/features/builds/validation/readinessValidator";
import { runAndroidBuildWorkerAttempt } from "@/features/builds/worker/androidWorker";
import { buildNativeExportArchive, compileNativeProject } from "@/features/codegen";
import {
  applyComponentPropertyPatch,
  applicationToCollaborativeDocument,
  collaborativeDocumentToApplication,
} from "@/features/collaboration/core/CollaborativeDocument";
import { performThreeWayMerge } from "@/features/collaboration/workspace/TeamWorkspaceServices";
import { createShoppingAppIntegrationsPreset } from "@/features/integrations/runtime/applicationDataRuntime";
import { getRuntimeEnvironmentReport, logStructuredEvent } from "@/lib/env";

describe("Phase 12 — Production Readiness, Security & Full E2E Acceptance Suite", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("enforces runtime environment & live billing safety guards and redacts log secrets", () => {
    const safeReport = getRuntimeEnvironmentReport();
    expect(safeReport.billingMode).toBe("test");
    expect(safeReport.livePaymentsAllowed).toBe(false);

    // Attempting BILLING_MODE=live without live merchant keys & COMMERCIAL_LEGAL_APPROVED=true must error safely
    vi.stubEnv("BILLING_MODE", "live");
    vi.stubEnv("LIVE_PAYMENTS_ENABLED", "true");
    vi.stubEnv("COMMERCIAL_LEGAL_APPROVED", "false");
    const blockedLiveReport = getRuntimeEnvironmentReport();
    expect(blockedLiveReport.livePaymentsAllowed).toBe(false);
    expect(blockedLiveReport.errors.length).toBeGreaterThan(0);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logStructuredEvent({
      level: "warn",
      event: "security.redaction_check",
      context: {
        apiKey: "sk-secret1234567890",
        notes: "Contains secret sb_secret_abcd123456",
      },
    });
    const logged = String(warnSpy.mock.calls[0]?.[0] ?? "");
    expect(logged).toContain("[REDACTED]");
    expect(logged).not.toContain("sk-secret1234567890");
    expect(logged).not.toContain("sb_secret_abcd123456");
    warnSpy.mockRestore();
  });

  it("exposes healthy /api/health readiness telemetry, SEO sitemap/robots, security headers & validated /api/contact", { timeout: 15000 }, async () => {
    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    const healthBody = (await healthRes.json()) as {
      ok: boolean;
      status: string;
      checks: { billingMode: string; livePaymentsAllowed: boolean };
    };
    expect(healthBody.ok).toBe(true);
    expect(healthBody.status).toBe("ok");
    expect(healthBody.checks.billingMode).toBe("test");
    expect(healthBody.checks.livePaymentsAllowed).toBe(false);

    const entries = sitemap();
    expect(entries.some((e) => e.url.endsWith("/refund-policy"))).toBe(true);
    expect(entries.some((e) => e.url.endsWith("/pricing"))).toBe(true);

    const robotsRules = robots();
    expect(JSON.stringify(robotsRules)).toContain("/studio/");
    expect(JSON.stringify(robotsRules)).toContain("/admin/");

    const headerRules = await nextConfig.headers?.();
    const headerKeys = new Set((headerRules?.[0]?.headers ?? []).map((h) => h.key));
    expect(headerKeys.has("X-Content-Type-Options")).toBe(true);
    expect(headerKeys.has("Referrer-Policy")).toBe(true);
    expect(headerKeys.has("X-Frame-Options")).toBe(true);

    const badContact = await contactPost(
      new NextRequest("http://localhost:3000/api/contact", {
        method: "POST",
        body: JSON.stringify({ name: "A", email: "bad", message: "short" }),
      }),
    );
    expect(badContact.status).toBe(400);

    const okContact = await contactPost(
      new NextRequest("http://localhost:3000/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: "Riya Kapoor",
          email: "riya@example.com",
          topic: "enterprise",
          message: "Evaluating LostGit Native Studio dedicated Android and iOS build runners.",
        }),
      }),
    );
    expect(okContact.status).toBe(200);
    const contactJson = (await okContact.json()) as { ok: boolean; ticketId: string };
    expect(contactJson.ok).toBe(true);
    expect(contactJson.ticketId).toMatch(/^sup_/);
  });

  it("executes full E2E flow: AI shopping app -> native Kotlin/Swift codegen -> build ZIP -> authorized artifact download -> test billing & admin guard -> CRDT merge", async () => {
    // 1. AI Proposal -> Schema mutation -> Storefront Backend preset
    const baseApp = blankApp("LostGit Shopping", "#1D4ED8", "dark");
    const aiCtx = buildAIContext({
      projectId: "prj_e2e_shop",
      app: baseApp,
      baseRevision: 1,
      baseLocalRevision: "rev_1",
      activeScreenId: baseApp.initialScreenId,
      selectedIds: [],
      memory: [],
      prompt: "Build a shopping app with cart and checkout",
    });
    const plan = generateApplicationPlan("Build a shopping app with cart and checkout", aiCtx);
    const proposal = buildDeterministicProposal({
      prompt: "Build a shopping app with cart and checkout",
      intent: "generate_application",
      ctx: aiCtx,
      providerId: "test-fixture",
      modelId: "lostgit-fixture-v1",
      isSimulated: true,
      plan,
    });
    const applied = applyOperationsToClone(baseApp, proposal);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;

    const shopApp = applied.nextApp;
    shopApp.integrations = createShoppingAppIntegrationsPreset();
    expect(shopApp.screens.length).toBeGreaterThanOrEqual(4);

    // 2. Native Codegen + Combined Export Bundle
    const compiled = compileNativeProject(shopApp, {
      target: "both",
      applicationName: "LostGit Shopping",
      packageName: "com.lostgit.shopping",
      bundleId: "com.lostgit.shopping",
      includeTests: true,
      includeDocs: true,
      includeComments: true,
    });
    expect(compiled.diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
    expect(compiled.files.some((f) => f.language === "kotlin")).toBe(true);
    expect(compiled.files.some((f) => f.language === "swift")).toBe(true);

    const zipBundle = buildNativeExportArchive(shopApp, {
      target: "both",
      applicationName: "LostGit Shopping",
      packageName: "com.lostgit.shopping",
      bundleId: "com.lostgit.shopping",
      includeTests: true,
      includeDocs: true,
      includeComments: true,
    });
    expect(zipBundle.blob.size).toBeGreaterThan(500);

    // 3. Build Queue -> Immutable Snapshot -> Source-ZIP Worker -> /api/builds/[buildId]/download authz
    const snapshot = createImmutableBuildSnapshot(shopApp, "prj_e2e_shop", 1);
    const enqueued = sharedBuildOrchestrator.enqueueBuild({
      request: {
        projectId: "prj_e2e_shop",
        workspaceId: "ws_e2e_owner",
        requestedBy: "usr_owner",
        platform: "android",
        artifactType: "source-zip",
        mode: "debug",
        environmentId: "development",
        sourceRevision: 1,
        compilerVersion: "7.0.0",
        applicationName: "LostGit Shopping",
        applicationIdentifier: "com.lostgit.shopping",
        versionName: "1.0.0",
        buildNumber: 1,
        operationId: `op_e2e_${Date.now()}`,
      },
      snapshotId: snapshot.id,
      snapshotSha256: snapshot.sha256,
      toolchainVersion: "Gradle-8.11.1",
    });
    expect(enqueued.ok).toBe(true);
    if (!enqueued.ok) return;

    const claimed = sharedBuildOrchestrator.claimNextJob("e2e_worker", "android");
    expect(claimed?.job.id).toBe(enqueued.job.id);
    await runAndroidBuildWorkerAttempt({
      orchestrator: sharedBuildOrchestrator,
      job: enqueued.job,
      attemptId: claimed!.attempt.id,
      leaseToken: claimed!.attempt.leaseToken!,
      snapshotApp: shopApp,
    });

    const completedJob = sharedBuildOrchestrator.getJob(enqueued.job.id)!;
    expect(completedJob.status).toBe("succeeded");
    const artifactId = completedJob.artifacts[0]!.id;

    // Cross-workspace unauthorized attempt returns 403
    const crossWsRes = await downloadArtifactGet(
      new NextRequest(
        `http://localhost:3000/api/builds/${enqueued.job.id}/download?artifactId=${artifactId}&workspaceId=ws_attacker&role=owner`,
      ),
      { params: Promise.resolve({ buildId: enqueued.job.id }) },
    );
    expect(crossWsRes.status).toBe(403);

    // Mint & consume single-display artifact share link
    const mintRes = await createShareLinkPost(
      new NextRequest(`http://localhost:3000/api/builds/${enqueued.job.id}/download`, {
        method: "POST",
        body: JSON.stringify({
          artifactId,
          workspaceId: "ws_e2e_owner",
          createdBy: "usr_owner",
          ttlMinutes: 60,
          downloadLimit: 2,
        }),
      }),
      { params: Promise.resolve({ buildId: enqueued.job.id }) },
    );
    expect(mintRes.status).toBe(200);
    const mintData = (await mintRes.json()) as { rawToken: string };

    const tokenRes = await downloadArtifactGet(
      new NextRequest(
        `http://localhost:3000/api/builds/${enqueued.job.id}/download?artifactId=${artifactId}&token=${encodeURIComponent(mintData.rawToken)}`,
      ),
      { params: Promise.resolve({ buildId: enqueued.job.id }) },
    );
    expect(tokenRes.status).toBe(200);

    // 4. Billing Test Checkout -> Verified Razorpay HMAC Webhook -> Admin Authz Guard
    const checkoutRes = await checkoutPost(
      new NextRequest("http://localhost:3000/api/billing/checkout", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: "ws_e2e_owner",
          actorUserId: "usr_owner",
          actorRole: "owner",
          checkoutType: "subscription",
          provider: "razorpay",
          currency: "INR",
          billingInterval: "month",
          planSlug: "pro",
          operationId: `op_chk_${Date.now()}`,
        }),
      }),
    );
    expect(checkoutRes.status).toBe(201);
    const checkoutJson = (await checkoutRes.json()) as { session: { id: string } };

    const webhookPayload = JSON.stringify({
      id: `evt_e2e_${Date.now()}`,
      event: "payment.captured",
      workspaceId: "ws_e2e_owner",
      checkoutSessionId: checkoutJson.session.id,
      providerPaymentId: `pay_e2e_${Date.now()}`,
    });
    const webhookRes = await razorpayWebhookPost(
      new NextRequest("http://localhost:3000/api/billing/webhooks/razorpay", {
        method: "POST",
        headers: signTestWebhookPayload("razorpay", webhookPayload),
        body: webhookPayload,
      }),
    );
    expect(webhookRes.status).toBe(200);

    // Non-admin user rejected on /api/admin/billing
    const unauthAdmin = await adminBillingGet(
      new NextRequest("http://localhost:3000/api/admin/billing?adminUserId=usr_non_admin"),
    );
    expect(unauthAdmin.status).toBe(403);

    // 5. Real-time CRDT Convergence & 3-Way Branch Merge
    const ydocA = applicationToCollaborativeDocument(shopApp, new Y.Doc(), "system:init");
    const ydocB = new Y.Doc();
    Y.applyUpdate(ydocB, Y.encodeStateAsUpdate(ydocA), "system:init");

    const firstCompId = shopApp.screens[0]!.components[0]!.id;
    applyComponentPropertyPatch(ydocA, firstCompId, "shared", { x: 24 }, "local:userA");
    applyComponentPropertyPatch(ydocB, firstCompId, "ios", { radius: 18 }, "local:userB");

    Y.applyUpdate(ydocA, Y.encodeStateAsUpdate(ydocB), "remote:sync");
    Y.applyUpdate(ydocB, Y.encodeStateAsUpdate(ydocA), "remote:sync");

    const syncedA = collaborativeDocumentToApplication(ydocA);
    const syncedB = collaborativeDocumentToApplication(ydocB);
    expect(syncedA.screens[0]!.components[0]!.props.x).toBe(24);
    expect(syncedA.screens[0]!.components[0]!.overrides.ios?.radius).toBe(18);
    expect(syncedB.screens[0]!.components[0]!.overrides.ios?.radius).toBe(18);

    const mergeRes = performThreeWayMerge(shopApp, syncedA, syncedB);
    expect(mergeRes.conflicts).toHaveLength(0);
    expect(mergeRes.mergedApp.name).toBe(shopApp.name);
  });
});
