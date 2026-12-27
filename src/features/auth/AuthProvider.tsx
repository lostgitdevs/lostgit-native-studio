"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ensureProfile, fetchUserPreferences, signOutCloud } from "@/features/auth/service";
import { fetchNotifications, fetchUserWorkspaces } from "@/features/workspaces/service";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { clearPendingAutosave, useEditorStore } from "@/stores/editor-store";
import { useSession } from "@/stores/session-store";
import type { UserProfile } from "@/types/cloud";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  cloudConfigured: boolean;
  refreshAccountContext: () => Promise<void>;
  logout: (scope?: "local" | "others" | "global") => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const lastUserIdRef = useRef<string | null>(null);

  const cloudConfigured = isSupabaseConfigured();
  const profile = useCloudWorkspaceStore((s) => s.profile);

  const bootstrapUser = async (nextSession: Session | null) => {
    const nextUser = nextSession?.user ?? null;

    // Account switching / logout isolation: clear previous user's memory & workspace caches cleanly
    if (lastUserIdRef.current && lastUserIdRef.current !== nextUser?.id) {
      queryClient.clear();
      clearPendingAutosave();
      useCloudWorkspaceStore.getState().resetForAccountChange();
      useEditorStore.setState({ projectId: null, app: null, selectedIds: [], past: [], future: [], revision: 0, txBaseApp: null, txLabel: null });
    }

    lastUserIdRef.current = nextUser?.id ?? null;
    setSession(nextSession);
    setUser(nextUser);

    if (!nextUser) {
      useCloudWorkspaceStore.getState().resetForAccountChange();
      setLoading(false);
      return;
    }

    try {
      const [provProfile, prefs, workspaces, notifs] = await Promise.all([
        ensureProfile(nextUser),
        fetchUserPreferences(nextUser.id),
        fetchUserWorkspaces(nextUser.id),
        fetchNotifications(nextUser.id),
      ]);

      const wsStore = useCloudWorkspaceStore.getState();
      wsStore.setAccountSession(nextUser.id, provProfile, prefs);
      wsStore.setWorkspaces(workspaces, prefs?.lastWorkspaceId ?? null);
      wsStore.setNotifications(notifs);

      const activeWs = wsStore.getActiveWorkspace();
      useSession.getState().signIn({
        name: provProfile.displayName || provProfile.fullName || nextUser.email || "Developer",
        email: nextUser.email ?? "",
      });
      if (activeWs) {
        useSession.getState().update({ workspace: activeWs.name, role: activeWs.role });
      }
    } catch {
      // Keep editor usable offline even if transient bootstrap fails
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!cloudConfigured) {
      setLoading(false);
      return;
    }

    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;
    void client.auth.getSession().then(({ data }) => {
      if (mounted) {
        void bootstrapUser(data.session ?? null);
      }
    });

    const { data: subscription } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        void bootstrapUser(nextSession ?? null);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudConfigured]);

  const refreshAccountContext = async () => {
    if (!cloudConfigured) return;
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { data } = await client.auth.getSession();
    await bootstrapUser(data.session ?? null);
  };

  const logout = async (scope: "local" | "others" | "global" = "local") => {
    if (cloudConfigured) {
      await signOutCloud(scope);
    }
    if (scope !== "others") {
      queryClient.clear();
      useCloudWorkspaceStore.getState().resetForAccountChange();
      clearPendingAutosave();
      useSession.getState().signOut();
      useEditorStore.setState({ projectId: null, app: null, selectedIds: [], past: [], future: [], revision: 0, txBaseApp: null, txLabel: null });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        cloudConfigured,
        refreshAccountContext,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

export function useCurrentUser() {
  return useAuth().user;
}

export function useProfile() {
  return useAuth().profile;
}

export function RequireAuth({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { user, loading, cloudConfigured } = useAuth();
  const { signedIn } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (cloudConfigured && !user) {
      router.replace("/login");
    } else if (!cloudConfigured && !signedIn) {
      router.replace("/login");
    }
  }, [cloudConfigured, loading, router, signedIn, user]);

  if (loading) return fallback ?? null;
  if (cloudConfigured && !user) return fallback ?? null;
  return <>{children}</>;
}

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading, cloudConfigured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && cloudConfigured && user) {
      router.replace("/dashboard");
    }
  }, [cloudConfigured, loading, router, user]);

  return <>{children}</>;
}
