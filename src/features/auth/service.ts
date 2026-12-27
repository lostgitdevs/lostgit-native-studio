import type { AuthError, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabasePublicConfig, isSupabaseConfigured } from "@/lib/supabase/config";
import type { Database, Json } from "@/lib/supabase/database.types";
import { CloudError, mapSupabaseError } from "@/lib/supabase/errors";
import type { UserPreferences, UserProfile } from "@/types/cloud";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type PrefRow = Database["public"]["Tables"]["user_preferences"]["Row"];

function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    fullName: row.full_name,
    displayName: row.display_name,
    avatarPath: row.avatar_path,
    bio: row.bio,
    designation: row.designation,
    websiteUrl: row.website_url,
    githubUrl: row.github_url,
    linkedinUrl: row.linkedin_url,
    country: row.country,
    timezone: row.timezone,
    preferredLanguage: row.preferred_language,
    onboardingCompleted: row.onboarding_completed,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPrefsRow(row: PrefRow): UserPreferences {
  return {
    id: row.id,
    userId: row.user_id,
    theme: (row.theme as UserPreferences["theme"]) || "dark",
    language: row.language || "en",
    editorPreferences: (row.editor_preferences as Record<string, unknown>) ?? {},
    notificationPreferences: (row.notification_preferences as Record<string, boolean>) ?? {},
    motionPreferences: (row.motion_preferences as Record<string, boolean>) ?? {},
    defaultPlatform: (row.default_platform as UserPreferences["defaultPlatform"]) || "both",
    defaultDevice: row.default_device || "pixel-9",
    lastWorkspaceId: row.last_workspace_id,
  };
}

function translateAuthError(error: AuthError | null, fallback: string): CloudError {
  if (!error) return new CloudError("CLOUD_SAVE_FAILED", fallback);
  const msg = error.message.toLowerCase();
  if (msg.includes("email not confirmed")) {
    return new CloudError("EMAIL_NOT_VERIFIED", "Check your inbox and verify your email address before signing in.");
  }
  if (msg.includes("invalid login credentials")) {
    return new CloudError("AUTH_REQUIRED", "Incorrect email or password.");
  }
  return new CloudError("CLOUD_SAVE_FAILED", error.message);
}

let inFlightProfilePromise: Promise<UserProfile> | null = null;
let inFlightUserId: string | null = null;

/**
 * Obtains the authenticated user's profile idempotently via public.ensure_profile() RPC.
 * Handles concurrent callers safely so onboarding/dashboard mount does not duplicate requests.
 */
export async function ensureProfile(user?: User | null): Promise<UserProfile> {
  const client = getSupabaseBrowserClient();
  if (!client || !isSupabaseConfigured()) {
    throw new CloudError("AUTH_REQUIRED", "Supabase cloud credentials are not configured.");
  }

  let authUser = user;
  if (!authUser) {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      throw new CloudError("AUTH_REQUIRED", "Authentication required.");
    }
    authUser = data.user;
  }

  if (inFlightProfilePromise && inFlightUserId === authUser.id) {
    return inFlightProfilePromise;
  }

  inFlightUserId = authUser.id;
  inFlightProfilePromise = (async () => {
    const { data: existing } = await client
      .from("profiles")
      .select("*")
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (existing) return mapProfileRow(existing as ProfileRow);

    const { data: created, error } = await client.rpc("ensure_profile");
    if (error || !created) {
      throw mapSupabaseError(error, "Could not provision user profile.");
    }
    return mapProfileRow(created as ProfileRow);
  })();

  try {
    return await inFlightProfilePromise;
  } finally {
    inFlightProfilePromise = null;
    inFlightUserId = null;
  }
}

export async function signUpWithEmail(input: { email: string; password: string; fullName: string }) {
  const client = getSupabaseBrowserClient();
  const cfg = getSupabasePublicConfig();
  if (!client || !cfg.isConfigured) {
    throw new CloudError("AUTH_REQUIRED", "Configure NEXT_PUBLIC_SUPABASE_URL & KEY in .env.local to register cloud accounts.");
  }

  const redirectTo = `${window.location.origin}/auth/callback?next=/onboarding`;
  const { data, error } = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: input.fullName.trim(),
        name: input.fullName.trim(),
      },
    },
  });

  if (error) throw translateAuthError(error, "Unable to create account.");

  return {
    user: data.user,
    session: data.session,
    requiresEmailVerification: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(input: { email: string; password: string }) {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new CloudError("AUTH_REQUIRED", "Supabase cloud credentials are not configured.");
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });
  if (error) throw translateAuthError(error, "Sign in failed.");
  return data;
}

export async function signInWithOAuth(provider: "google" | "github", nextPath = "/dashboard") {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new CloudError("AUTH_REQUIRED", "Configure Supabase environment variables and OAuth provider credentials first.");
  }
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  });
  if (error) throw translateAuthError(error, `Could not launch ${provider} sign in.`);
}

export async function resendVerificationEmail(email: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
  const { error } = await client.auth.resend({
    type: "signup",
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding` },
  });
  if (error) throw translateAuthError(error, "Unable to resend verification email.");
}

export async function requestPasswordReset(email: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
  });
  if (error) throw translateAuthError(error, "Unable to send password reset instructions.");
}

export async function updatePassword(newPassword: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw translateAuthError(error, "Unable to update password.");
}

export async function signOutCloud(scope: "local" | "others" | "global" = "local") {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  const { error } = await client.auth.signOut({ scope });
  if (error) throw translateAuthError(error, "Sign out failed.");
}

export async function updateProfile(
  userId: string,
  patch: Partial<
    Pick<
      UserProfile,
      | "username"
      | "fullName"
      | "displayName"
      | "avatarPath"
      | "bio"
      | "designation"
      | "websiteUrl"
      | "githubUrl"
      | "linkedinUrl"
      | "country"
      | "timezone"
      | "preferredLanguage"
      | "onboardingCompleted"
    >
  >,
): Promise<UserProfile> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");

  const { data, error } = await client
    .from("profiles")
    .update({
      ...(patch.username !== undefined ? { username: patch.username } : {}),
      ...(patch.fullName !== undefined ? { full_name: patch.fullName } : {}),
      ...(patch.displayName !== undefined ? { display_name: patch.displayName } : {}),
      ...(patch.avatarPath !== undefined ? { avatar_path: patch.avatarPath } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
      ...(patch.designation !== undefined ? { designation: patch.designation } : {}),
      ...(patch.websiteUrl !== undefined ? { website_url: patch.websiteUrl } : {}),
      ...(patch.githubUrl !== undefined ? { github_url: patch.githubUrl } : {}),
      ...(patch.linkedinUrl !== undefined ? { linkedin_url: patch.linkedinUrl } : {}),
      ...(patch.country !== undefined ? { country: patch.country } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.preferredLanguage !== undefined ? { preferred_language: patch.preferredLanguage } : {}),
      ...(patch.onboardingCompleted !== undefined ? { onboarding_completed: patch.onboardingCompleted } : {}),
    })
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) throw mapSupabaseError(error, "Could not update profile.");
  return mapProfileRow(data as ProfileRow);
}

export async function fetchUserPreferences(userId: string): Promise<UserPreferences | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;
  const { data } = await client.from("user_preferences").select("*").eq("user_id", userId).maybeSingle();
  return data ? mapPrefsRow(data as PrefRow) : null;
}

export async function saveUserPreferences(
  userId: string,
  patch: Partial<Omit<UserPreferences, "id" | "userId">>,
): Promise<UserPreferences> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new CloudError("AUTH_REQUIRED", "Supabase not configured.");

  const { data, error } = await client
    .from("user_preferences")
    .upsert(
      {
        user_id: userId,
        ...(patch.theme !== undefined ? { theme: patch.theme } : {}),
        ...(patch.language !== undefined ? { language: patch.language } : {}),
        ...(patch.editorPreferences !== undefined ? { editor_preferences: patch.editorPreferences as Json } : {}),
        ...(patch.notificationPreferences !== undefined
          ? { notification_preferences: patch.notificationPreferences as Json }
          : {}),
        ...(patch.motionPreferences !== undefined ? { motion_preferences: patch.motionPreferences as Json } : {}),
        ...(patch.defaultPlatform !== undefined ? { default_platform: patch.defaultPlatform } : {}),
        ...(patch.defaultDevice !== undefined ? { default_device: patch.defaultDevice } : {}),
        ...(patch.lastWorkspaceId !== undefined ? { last_workspace_id: patch.lastWorkspaceId } : {}),
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single();

  if (error || !data) throw mapSupabaseError(error, "Could not persist user preferences.");
  return mapPrefsRow(data as PrefRow);
}
