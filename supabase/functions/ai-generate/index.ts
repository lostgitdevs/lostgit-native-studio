import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { errorResponse, jsonResponse } from "../_shared/errors.ts";

serve(async (req) => {
  const cors = corsHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const { user, adminClient } = await requireAuthenticatedUser(req);
  if (!user || !adminClient) return errorResponse("AI_PERMISSION_DENIED", "Sign in required.", 401, cors);

  try {
    const body = (await req.json()) as { projectId?: string; prompt?: string };
    if (!body.projectId || !body.prompt) {
      return errorResponse("AI_REQUEST_INVALID", "projectId and prompt are required.", 400, cors);
    }

    const { data: project } = await adminClient
      .from("projects")
      .select("workspace_id")
      .eq("id", body.projectId)
      .maybeSingle();

    if (!project) return errorResponse("AI_PERMISSION_DENIED", "Project inaccessible.", 403, cors);

    const { data: member } = await adminClient
      .from("workspace_members")
      .select("role, status")
      .eq("workspace_id", project.workspace_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!member || member.status !== "active" || !["owner", "admin", "editor"].includes(member.role)) {
      return errorResponse("AI_PERMISSION_DENIED", "Workspace editor permission required.", 403, cors);
    }

    return jsonResponse({
      ok: true,
      authorizedWorkspaceId: project.workspace_id,
      paidEnabled: Deno.env.get("AI_PAID_REQUESTS_ENABLED") === "true",
    }, 200, cors);
  } catch (err) {
    return errorResponse("AI_PROVIDER_UNAVAILABLE", err instanceof Error ? err.message : "Gateway failure", 500, cors);
  }
});
