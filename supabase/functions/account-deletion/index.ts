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

    // Block deletion if user owns any active team workspace with other members
    const { data: ownedTeams } = await adminClient
      .from("workspace_members")
      .select("workspace_id, workspaces!inner(workspace_type, name)")
      .eq("user_id", user.id)
      .eq("role", "owner")
      .eq("status", "active");

    const teamOwned = (ownedTeams ?? []).filter(
      (row: { workspaces?: { workspace_type?: string } | { workspace_type?: string }[] }) => {
        const ws = Array.isArray(row.workspaces) ? row.workspaces[0] : row.workspaces;
        return ws?.workspace_type === "team";
      },
    );

    if (teamOwned.length > 0) {
      return errorResponse(
        "WORKSPACE_ACCESS_DENIED",
        "Transfer ownership or delete your team workspaces before deleting your account.",
        409,
        cors,
      );
    }

    const { error } = await adminClient.auth.admin.deleteUser(user.id);
    if (error) return errorResponse("CLOUD_SAVE_FAILED", error.message, 500, cors);

    return jsonResponse({ ok: true, deletedUserId: user.id }, 200, cors);
  } catch (err) {
    return errorResponse("CLOUD_SAVE_FAILED", err instanceof Error ? err.message : "Account deletion error", 500, cors);
  }
});
