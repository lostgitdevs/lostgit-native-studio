import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { errorResponse, jsonResponse } from "../_shared/errors.ts";

serve(async (req) => {
  const cors = corsHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const { user, adminClient } = await requireAuthenticatedUser(req);
    if (!user || !adminClient) return errorResponse("AUTH_REQUIRED", "Sign in required.", 401, cors);

    const { projectId } = (await req.json()) as { projectId?: string };
    if (!projectId) return errorResponse("PROJECT_NOT_FOUND", "projectId required.", 400, cors);

    const { data: project } = await adminClient
      .from("projects")
      .select("workspace_id")
      .eq("id", projectId)
      .maybeSingle();

    if (!project) return errorResponse("PROJECT_NOT_FOUND", "Project not found.", 404, cors);

    const { data: member } = await adminClient
      .from("workspace_members")
      .select("role, status")
      .eq("workspace_id", project.workspace_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!member || member.status !== "active" || !["owner", "admin", "editor"].includes(member.role)) {
      return errorResponse("PROJECT_ACCESS_DENIED", "Insufficient permission to clean up assets.", 403, cors);
    }

    const { data: staleAssets } = await adminClient
      .from("project_assets")
      .select("id, storage_bucket, storage_path")
      .eq("project_id", projectId)
      .in("status", ["failed", "deleted"]);

    let removedCount = 0;
    for (const asset of staleAssets ?? []) {
      await adminClient.storage.from(asset.storage_bucket).remove([asset.storage_path]);
      await adminClient.from("project_assets").delete().eq("id", asset.id);
      removedCount++;
    }

    return jsonResponse({ ok: true, removedCount }, 200, cors);
  } catch (err) {
    return errorResponse("STORAGE_UPLOAD_FAILED", err instanceof Error ? err.message : "Asset cleanup error", 500, cors);
  }
});
