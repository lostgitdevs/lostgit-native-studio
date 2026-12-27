import { describe, expect, it } from "vitest";
import { seedProjects } from "@/data/projects";
import { sanitizeRedirectPath } from "@/features/auth/validation";
import { diffAppSchemas } from "@/features/sync/ConflictResolver";
import { ProjectSyncEngine, type SyncTransport } from "@/features/sync/SyncEngine";
import { canAssignRole, canManageMember, hasPermission } from "@/features/workspaces/permissions";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { mapSupabaseError } from "@/lib/supabase/errors";
import { validateUploadFile } from "@/lib/supabase/storage";

describe("Phase 05 Backend, Auth, RBAC, Security & Sync Engine", () => {
  it("enforces workspace role permission matrix and prevents privilege escalation", () => {
    expect(hasPermission("owner", "workspace.delete")).toBe(true);
    expect(hasPermission("owner", "workspace.transfer_ownership")).toBe(true);
    expect(hasPermission("admin", "members.invite")).toBe(true);
    expect(hasPermission("admin", "workspace.transfer_ownership")).toBe(false);
    expect(hasPermission("editor", "project.edit")).toBe(true);
    expect(hasPermission("editor", "project.delete")).toBe(false);
    expect(hasPermission("viewer", "project.view")).toBe(true);
    expect(hasPermission("viewer", "project.edit")).toBe(false);
    expect(hasPermission("viewer", "asset.upload")).toBe(false);

    expect(canAssignRole("owner", "admin")).toBe(true);
    expect(canAssignRole("admin", "admin")).toBe(false);
    expect(canAssignRole("admin", "editor")).toBe(true);
    expect(canManageMember("admin", "owner", false)).toBe(false);
    expect(canManageMember("owner", "owner", true)).toBe(false);
    expect(canManageMember("editor", "editor", true)).toBe(true);
  });

  it("blocks open redirects in OAuth/login callback paths", () => {
    expect(sanitizeRedirectPath("/dashboard/projects")).toBe("/dashboard/projects");
    expect(sanitizeRedirectPath("/studio/prj_1/design")).toBe("/studio/prj_1/design");
    expect(sanitizeRedirectPath("https://evil.example/phish")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/javascript:alert(1)")).toBe("/dashboard");
  });

  it("handles missing Supabase env gracefully without crashing offline/public routes", () => {
    const cfg = getSupabasePublicConfig();
    expect(typeof cfg.isConfigured).toBe("boolean");
    expect(cfg.appName).toBe("LostGit Native Studio");
    const mapped = mapSupabaseError({ code: "42501", message: "permission denied" });
    expect(mapped.code).toBe("PROJECT_ACCESS_DENIED");
  });

  it("validates uploaded assets and blocks XSS/active script inside SVG uploads", async () => {
    const cleanPng = new File([new Uint8Array([137, 80, 78, 71])], "product.png", { type: "image/png" });
    const ok = await validateUploadFile(cleanPng);
    expect(ok.extension).toBe("png");

    const unsafeSvg = new File(['<svg><script>alert(1)</script></svg>'], "evil.svg", {
      type: "image/svg+xml",
    });
    await expect(validateUploadFile(unsafeSvg)).rejects.toThrow(/unsafe active scripts/i);
  });

  it("executes deterministic atomic saves, revision conflicts, idempotency, and account-switch isolation (simulated transport)", async () => {
    let serverRev = 1;
    const appliedOps = new Map<string, number>();

    const mockTransport: SyncTransport = {
      saveDocument: async (params) => {
        const existing = appliedOps.get(params.operationId);
        if (existing !== undefined) {
          return {
            ok: true,
            revision: existing,
            operationId: params.operationId,
            alreadyApplied: true,
            updatedAt: new Date().toISOString(),
          };
        }
        if (params.expectedRevision !== serverRev) {
          return {
            ok: false,
            code: "REVISION_CONFLICT",
            message: "Revision mismatch",
            serverRevision: serverRev,
            retryable: false,
          };
        }
        serverRev += 1;
        appliedOps.set(params.operationId, serverRev);
        return {
          ok: true,
          revision: serverRev,
          operationId: params.operationId,
          updatedAt: new Date().toISOString(),
        };
      },
      fetchLatestRevision: async () => ({
        revision: serverRev,
        document: seedProjects[0]!.app,
      }),
    };

    const engine = new ProjectSyncEngine(mockTransport);
    const baseDoc = structuredClone(seedProjects[0]!.app);

    await engine.initProject({
      localProjectId: "local_shop",
      remoteProjectId: "remote_uuid_shop",
      accountId: "user_a",
      workspaceId: "ws_team",
      revision: 1,
      baselineDocument: baseDoc,
    });

    // User A edits locally and syncs cleanly -> rev 2
    const modifiedA = structuredClone(baseDoc);
    modifiedA.name = "LostGit Shopping App";
    await engine.recordLocalEdit("local_shop", modifiedA);
    const syncedA = await engine.flushCloudSave("local_shop", modifiedA, "user_a");
    expect(syncedA.state).toBe("synced");
    expect(syncedA.lastConfirmedRevision).toBe(2);

    // User B advances cloud revision concurrently -> rev 3
    serverRev = 3;

    // User A edits with stale expected revision (2) -> triggers deterministic conflict
    const modifiedA2 = structuredClone(modifiedA);
    modifiedA2.theme.primary = "#2563EB";
    await engine.recordLocalEdit("local_shop", modifiedA2);
    const conflictState = await engine.flushCloudSave("local_shop", modifiedA2, "user_a");
    expect(conflictState.state).toBe("conflict");
    expect(conflictState.lastErrorCode).toBe("REVISION_CONFLICT");

    const diff = diffAppSchemas(modifiedA2, modifiedA);
    expect(diff.themeChanged).toBe(true);

    // Account switching: active account B cannot flush User A's project queued data
    const isolated = await engine.flushCloudSave("local_shop", modifiedA2, "user_b");
    expect(isolated.state).toBe("saved_locally");
  });
});
