export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
  appUrl: string;
  appName: string;
  cloudSyncEnabled: boolean;
  offlineModeEnabled: boolean;
  isConfigured: boolean;
  configurationIssues: string[];
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ""
  ).trim();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").trim();
  const appName = (process.env.NEXT_PUBLIC_APP_NAME ?? "LostGit Native Studio").trim();
  const cloudSyncEnabled = (process.env.NEXT_PUBLIC_ENABLE_CLOUD_SYNC ?? "true") !== "false";
  const offlineModeEnabled = (process.env.NEXT_PUBLIC_ENABLE_OFFLINE_MODE ?? "true") !== "false";

  const issues: string[] = [];
  if (!url) {
    issues.push("NEXT_PUBLIC_SUPABASE_URL is not configured.");
  } else if (!/^https?:\/\/.+/.test(url)) {
    issues.push("NEXT_PUBLIC_SUPABASE_URL must start with http:// or https://.");
  }
  if (!publishableKey) {
    issues.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not configured.");
  } else if (publishableKey.startsWith("sb_secret_") || publishableKey.includes("service_role")) {
    issues.push("Unsafe key detected in public env: never expose secret or service_role keys to the browser.");
  }

  return {
    url,
    publishableKey,
    appUrl,
    appName,
    cloudSyncEnabled,
    offlineModeEnabled,
    isConfigured: Boolean(url && publishableKey && issues.length === 0),
    configurationIssues: issues,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig().isConfigured;
}
