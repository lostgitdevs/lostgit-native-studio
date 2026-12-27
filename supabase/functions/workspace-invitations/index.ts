import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { errorResponse, jsonResponse } from "../_shared/errors.ts";

async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req) => {
  const cors = corsHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const { user, adminClient } = await requireAuthenticatedUser(req);
    if (!user || !adminClient) return errorResponse("AUTH_REQUIRED", "Sign in required.", 401, cors);

    const payload = (await req.json()) as {
      action?: "send" | "revoke";
      workspaceId?: string;
      email?: string;
      role?: "admin" | "editor" | "viewer";
      invitationId?: string;
    };

    if (!payload.workspaceId) return errorResponse("WORKSPACE_NOT_FOUND", "workspaceId is required.", 400, cors);

    const { data: membership } = await adminClient
      .from("workspace_members")
      .select("role, status")
      .eq("workspace_id", payload.workspaceId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership || membership.status !== "active" || !["owner", "admin"].includes(membership.role)) {
      return errorResponse("WORKSPACE_ACCESS_DENIED", "Only workspace owners and admins can manage invitations.", 403, cors);
    }

    if (payload.action === "revoke" && payload.invitationId) {
      await adminClient
        .from("workspace_invitations")
        .update({ status: "revoked", revoked_at: new Date().toISOString() })
        .eq("id", payload.invitationId)
        .eq("workspace_id", payload.workspaceId);

      return jsonResponse({ ok: true, revoked: true }, 200, cors);
    }

    const email = (payload.email ?? "").trim().toLowerCase();
    const role = payload.role ?? "editor";
    if (!email.includes("@")) return errorResponse("INVITATION_INVALID", "Valid recipient email required.", 400, cors);
    if (membership.role !== "owner" && role === "admin") {
      return errorResponse("WORKSPACE_ACCESS_DENIED", "Only owners may invite admins.", 403, cors);
    }

    const rawToken = crypto.randomUUID() + "-" + crypto.randomUUID();
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: created, error } = await adminClient
      .from("workspace_invitations")
      .insert({
        workspace_id: payload.workspaceId,
        invited_email: email,
        role,
        token_hash: tokenHash,
        invited_by: user.id,
        status: "pending",
        expires_at: expiresAt,
      })
      .select("id, invited_email, role, status, expires_at, created_at")
      .single();

    if (error) return errorResponse("INVITATION_INVALID", "Active invitation already exists or invalid email.", 409, cors);

    const appUrl = Deno.env.get("PUBLIC_APP_URL") ?? "https://builder.lostgit.com";
    const inviteUrl = `${appUrl}/dashboard/team?invite=${encodeURIComponent(rawToken)}`;

    // Optional Resend delivery if RESEND_API_KEY is configured in Supabase Secrets
    const resendKey = Deno.env.get("RESEND_API_KEY");
    let emailDelivered = false;
    if (resendKey) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "LostGit Native Studio <notifications@lostgit.com>",
          to: [email],
          subject: "You have been invited to a LostGit Native Studio workspace",
          html: `<p>You were invited as <strong>${role}</strong>.</p><p><a href="${inviteUrl}">Accept workspace invitation</a></p>`,
        }),
      });
      emailDelivered = res.ok;
    }

    return jsonResponse({ ok: true, invitation: created, emailDelivered, invitePath: `/dashboard/team?invite=${encodeURIComponent(rawToken)}` }, 201, cors);
  } catch (err) {
    return errorResponse("CLOUD_SAVE_FAILED", err instanceof Error ? err.message : "Invitation error", 500, cors);
  }
});
