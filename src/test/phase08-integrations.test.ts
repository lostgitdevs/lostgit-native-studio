import { describe, expect, it } from "vitest";
import { blankApp } from "@/data/apps";
import { buildAIContext } from "@/features/ai/engine/contextSerializer";
import { simulateProposal } from "@/features/ai/engine/proposalApplier";
import { buildDeterministicProposal } from "@/features/ai/agents/plannerAndGenerator";
import { compileNativeProject } from "@/features/codegen";
import { evaluateExpression } from "@/features/integrations/bindings/expressionEngine";
import { executeGraphQLOperation, validateGraphQLDocument } from "@/features/integrations/providers/graphqlAdapter";
import { importOpenApiSpec } from "@/features/integrations/providers/restAdapter";
import { SupabaseCustomerAdapter } from "@/features/integrations/providers/supabaseAdapter";
import {
  ApplicationDataRuntime,
  createShoppingAppIntegrationsPreset,
} from "@/features/integrations/runtime/applicationDataRuntime";
import {
  containsConfidentialSecret,
  redactStringSecrets,
  runIntegrationDiagnostics,
  sanitizeHeadersForLog,
  validateExternalEndpointUrl,
} from "@/features/integrations/security/redaction";
import { executeWorkflowDeterministically, validateWorkflowGraph } from "@/features/integrations/workflows/workflowEngine";
import { validateAppSchema } from "@/schemas/appSchema";
import type { Workflow } from "@/types";

describe("Phase 08 — Visual Backend Integration Engine", () => {
  it("validates backwards-compatible AppSchema with and without integrations", () => {
    const baseApp = blankApp("LostGit Store", "#2563EB", "dark");
    expect(validateAppSchema(baseApp).ok).toBe(true);

    baseApp.integrations = createShoppingAppIntegrationsPreset();
    const withBackend = validateAppSchema(baseApp);
    expect(withBackend.ok).toBe(true);
    if (withBackend.ok) {
      expect(withBackend.data.integrations?.queries.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("evaluates safe expressions, ternary logic, and pipes without eval", () => {
    const ctx = {
      variables: { cartCount: 3 },
      auth: { isAuthenticated: true, currentUser: { email: "buyer@lostgit.com" } },
      currentItem: { name: "LostGit Mechanical Keyboard", price: 149 },
    };

    expect(evaluateExpression("{{currentItem.price | currency:USD}}", ctx)).toBe("$149.00");
    expect(evaluateExpression("Hello {{auth.currentUser.email | uppercase}}", ctx)).toBe("Hello BUYER@LOSTGIT.COM");
    expect(evaluateExpression("cartCount > 0 ? 'Ready' : 'Empty'", ctx)).toBe("Ready");
    expect(evaluateExpression("currentItem.__proto__", ctx)).toBeUndefined();
  });

  it("enforces SSRF protection, header redaction, and secret detection", () => {
    expect(validateExternalEndpointUrl("https://api.stripe.com/v1/charges").ok).toBe(true);
    expect(validateExternalEndpointUrl("http://127.0.0.1:8080/internal").ok).toBe(false);
    expect(validateExternalEndpointUrl("http://169.254.169.254/latest/meta-data").ok).toBe(false);
    expect(validateExternalEndpointUrl("http://10.0.0.5/admin").ok).toBe(false);

    const headers = sanitizeHeadersForLog({
      Authorization: "Bearer super_secret_token",
      apikey: "sb_secret_123456789",
      Accept: "application/json",
    });
    expect(headers.Authorization).toBe("[REDACTED]");
    expect(headers.apikey).toBe("[REDACTED]");
    expect(headers.Accept).toBe("application/json");
    expect(containsConfidentialSecret("sb_secret_12345678")).toBe(true);
    expect(redactStringSecrets("Bearer abcdefgh123456")).toBe("[REDACTED]");

    const preset = createShoppingAppIntegrationsPreset();
    preset.dataSources[0]!.environments.development.publishableKey = "sb_secret_leaked_key";
    const diags = runIntegrationDiagnostics(preset);
    expect(diags.some((d) => d.code === "SECURITY_WARNING")).toBe(true);
  });

  it("executes Supabase fixture queries, filters, CRUD mutations, and offline sync cleanly", async () => {
    const preset = createShoppingAppIntegrationsPreset();
    const runtime = new ApplicationDataRuntime(preset);

    const health = await runtime.testDataSource("ds_supabase_shop");
    expect(health.ok).toBe(true);
    expect(health.data?.mode).toBe("fixture");

    // Unfiltered query
    const allProducts = await runtime.executeQuery("q_products", { searchQuery: "" });
    expect(allProducts.ok).toBe(true);
    expect(allProducts.data?.length).toBe(4);

    // Filtered search query
    const filtered = await runtime.executeQuery("q_products", { searchQuery: "keyboard" });
    expect(filtered.ok).toBe(true);
    expect(filtered.data?.length).toBe(1);
    expect(filtered.data?.[0]?.name).toBe("LostGit Mechanical Keyboard");

    // Customer auth isolation
    const signIn = await runtime.signInCustomer("shopper@example.com", "secret123");
    expect(signIn.ok).toBe(true);
    expect(runtime.getAuthExpressionState().currentUser?.email).toBe("shopper@example.com");

    // Online insert invalidates query cache & shows up in cart_items
    const added = await runtime.executeMutation(
      "mut_add_to_cart",
      {},
      { selectedProductName: "LostGit Mechanical Keyboard", selectedProductPrice: 149 },
    );
    expect(added.ok).toBe(true);
    const cart = await runtime.executeQuery("q_cart");
    expect(cart.data?.length).toBe(1);

    // Offline mutation queues and flushes on reconnect
    runtime.setOnline(false);
    const queued = await runtime.executeMutation(
      "mut_add_to_cart",
      {},
      { selectedProductName: "Atelier Ceramic Mug", selectedProductPrice: 28 },
    );
    expect(queued.queuedOffline).toBe(true);
    expect(runtime.getOfflineQueue().length).toBe(1);

    runtime.setOnline(true);
    const synced = await runtime.syncOfflineQueue();
    expect(synced.flushed).toBe(1);
    expect(runtime.getOfflineQueue().length).toBe(0);
    const refreshedCart = await runtime.executeQuery("q_cart");
    expect(refreshedCart.data?.length).toBe(2);
  });

  it("imports OpenAPI specs and validates GraphQL documents", async () => {
    const imported = importOpenApiSpec(
      {
        openapi: "3.0.0",
        servers: [{ url: "https://api.store.example.com" }],
        paths: {
          "/products": { get: { operationId: "listProducts", parameters: [{ name: "q", in: "query" }] } },
          "/orders": { post: { operationId: "submitOrder" } },
        },
      },
      "ds_rest_1",
    );
    expect(imported.operations.length).toBe(2);
    expect(imported.operations[0]?.queryParams).toHaveProperty("q");

    expect(validateGraphQLDocument("query GetProducts { products { id name } }").ok).toBe(true);
    expect(validateGraphQLDocument("not a valid document").ok).toBe(false);

    const ds = {
      id: "ds_gql",
      name: "GraphQL Store",
      provider: "graphql" as const,
      activeEnvironment: "development" as const,
      environments: {
        development: { baseUrl: "fixture://graphql" },
        staging: { baseUrl: "fixture://graphql" },
        production: { baseUrl: "fixture://graphql" },
      },
      status: "connected" as const,
      createdAt: "2026-12-27T00:00:00Z",
      updatedAt: "2026-12-27T00:00:00Z",
    };
    const gqlRes = await executeGraphQLOperation(ds, {
      id: "op_gql",
      name: "GetCatalog",
      dataSourceId: "ds_gql",
      operationType: "query",
      document: "query GetCatalog { items { id name } }",
      variablesTemplate: {},
    });
    expect(gqlRes.ok).toBe(true);
  });

  it("executes checkout workflow deterministically with Yes/No branching", async () => {
    const runtime = new ApplicationDataRuntime(createShoppingAppIntegrationsPreset());
    const checkoutWorkflow: Workflow = {
      id: "wf_checkout",
      name: "Checkout Flow",
      nodes: [
        { id: "n1", kind: "OnTap", category: "Triggers", label: "Checkout Tapped", position: { x: 0, y: 0 }, config: {} },
        { id: "n2", kind: "Condition", category: "Logic", label: "User Logged In?", position: { x: 200, y: 0 }, config: { condition: "auth.isAuthenticated" } },
        { id: "n3", kind: "Navigate", category: "Navigation", label: "Open Login", position: { x: 400, y: -80 }, config: { screenId: "scr_login" } },
        { id: "n4", kind: "Mutation", category: "Backend", label: "Create Order", position: { x: 400, y: 80 }, config: { mutationId: "mut_create_order" } },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2", sourceHandle: null, label: null },
        { id: "e2", source: "n2", target: "n3", sourceHandle: "no", label: "No" },
        { id: "e3", source: "n2", target: "n4", sourceHandle: "yes", label: "Yes" },
      ],
    };

    expect(validateWorkflowGraph(checkoutWorkflow).filter((i) => i.severity === "error").length).toBe(0);

    // Unauthenticated branch -> redirects to login screen
    const unauthRun = await executeWorkflowDeterministically(checkoutWorkflow, runtime, { cartTotal: "149" });
    expect(unauthRun.ok).toBe(true);
    expect(unauthRun.navigatedScreenId).toBe("scr_login");

    // Authenticated branch -> creates order
    await runtime.signInCustomer("buyer@lostgit.com", "pass123");
    const authRun = await executeWorkflowDeterministically(checkoutWorkflow, runtime, { cartTotal: "149" });
    expect(authRun.ok).toBe(true);
    expect(authRun.steps.some((s) => s.label === "Create Order" && s.status === "ok")).toBe(true);
  });

  it("supports AI search/filter backend proposals and compiles native Kotlin & Swift networking code without secrets", () => {
    const app = blankApp("LostGit Store", "#2563EB", "dark");
    app.integrations = createShoppingAppIntegrationsPreset();

    const ctx = buildAIContext({
      projectId: "proj_shop",
      app,
      baseRevision: 1,
      baseLocalRevision: "rev_1",
      activeScreenId: app.screens[0]!.id,
      selectedIds: [],
      memory: [],
      prompt: "Add a product search field and filter products by name",
    });

    const proposal = buildDeterministicProposal({
      prompt: "Add a product search field and filter products by name",
      intent: "logic_and_variables",
      ctx,
      providerId: "test-fixture",
      modelId: "lostgit-test-fixture-v1",
      isSimulated: true,
    });

    expect(proposal.operations.some((op) => op.type === "CREATE_QUERY")).toBe(true);
    const sim = simulateProposal(app, proposal);
    expect(sim.ok).toBe(true);
    expect(sim.nextApp?.integrations?.queries.some((q) => q.name === "fetchProductsByName")).toBe(true);

    const compiled = compileNativeProject(sim.nextApp!, {
      target: "both",
      applicationName: "LostGit Store",
      packageName: "com.lostgit.store",
      bundleId: "com.lostgit.store",
    });

    expect(compiled.success).toBe(true);
    const paths = compiled.files.map((f: { path: string }) => f.path);
    expect(paths.some((p) => p.endsWith("data/network/ApiClient.kt"))).toBe(true);
    expect(paths.some((p) => p.endsWith("data/repository/AppDataRepository.kt"))).toBe(true);
    expect(paths.some((p) => p.endsWith("auth/AuthRepository.kt"))).toBe(true);
    expect(paths.some((p) => p.endsWith("Networking/APIClient.swift"))).toBe(true);
    expect(paths.some((p) => p.endsWith("Data/Repositories/AppDataRepository.swift"))).toBe(true);
    expect(paths.some((p) => p.endsWith("Authentication/AuthService.swift"))).toBe(true);

    // Ensure no confidential secrets leak into generated files
    for (const file of compiled.files) {
      expect(containsConfidentialSecret(file.content)).toBe(false);
    }

    // Adapter unit verification directly
    const adapter = new SupabaseCustomerAdapter();
    expect(adapter).toBeDefined();
  });
});
