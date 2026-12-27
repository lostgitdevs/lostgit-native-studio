import { create } from "zustand";
import type {
  ActivityLogEntry,
  CloudNotification,
  UserPreferences,
  UserProfile,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceUsage,
} from "@/types/cloud";

interface CloudWorkspaceState {
  accountId: string | null;
  profile: UserProfile | null;
  preferences: UserPreferences | null;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  members: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
  notifications: CloudNotification[];
  activityLogs: ActivityLogEntry[];
  usage: WorkspaceUsage | null;
  accessRevokedMessage: string | null;

  setAccountSession: (accountId: string | null, profile: UserProfile | null, preferences?: UserPreferences | null) => void;
  setWorkspaces: (workspaces: Workspace[], preferredId?: string | null) => void;
  setActiveWorkspaceId: (workspaceId: string) => void;
  setWorkspaceDetails: (payload: {
    members?: WorkspaceMember[];
    invitations?: WorkspaceInvitation[];
    activityLogs?: ActivityLogEntry[];
    usage?: WorkspaceUsage | null;
  }) => void;
  setNotifications: (items: CloudNotification[]) => void;
  markNotificationReadLocal: (id: string) => void;
  markAllNotificationsReadLocal: () => void;
  setAccessRevokedMessage: (msg: string | null) => void;
  getActiveWorkspace: () => Workspace | null;
  getActiveRole: () => WorkspaceRole;
  resetForAccountChange: () => void;
}

export const useCloudWorkspaceStore = create<CloudWorkspaceState>((set, get) => ({
  accountId: null,
  profile: null,
  preferences: null,
  workspaces: [],
  activeWorkspaceId: null,
  members: [],
  invitations: [],
  notifications: [],
  activityLogs: [],
  usage: null,
  accessRevokedMessage: null,

  setAccountSession: (accountId, profile, preferences) =>
    set((s) => ({
      accountId,
      profile,
      preferences: preferences !== undefined ? preferences : s.preferences,
    })),

  setWorkspaces: (workspaces, preferredId) =>
    set((s) => {
      const targetId =
        workspaces.find((w) => w.id === (preferredId ?? s.activeWorkspaceId))?.id ??
        workspaces[0]?.id ??
        null;
      return {
        workspaces,
        activeWorkspaceId: targetId,
        accessRevokedMessage:
          s.activeWorkspaceId && !workspaces.some((w) => w.id === s.activeWorkspaceId)
            ? "Your access to the previous workspace changed. Local offline changes remain preserved on this device."
            : null,
      };
    }),

  setActiveWorkspaceId: (activeWorkspaceId) => set({ activeWorkspaceId, members: [], invitations: [], activityLogs: [] }),

  setWorkspaceDetails: (payload) =>
    set((s) => ({
      members: payload.members ?? s.members,
      invitations: payload.invitations ?? s.invitations,
      activityLogs: payload.activityLogs ?? s.activityLogs,
      usage: payload.usage !== undefined ? payload.usage : s.usage,
    })),

  setNotifications: (notifications) => set({ notifications }),

  markNotificationReadLocal: (id) =>
    set((s) => ({
      notifications: s.notifications.map((n) =>
        n.id === id && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n,
      ),
    })),

  markAllNotificationsReadLocal: () =>
    set((s) => {
      const now = new Date().toISOString();
      return { notifications: s.notifications.map((n) => ({ ...n, readAt: n.readAt ?? now })) };
    }),

  setAccessRevokedMessage: (accessRevokedMessage) => set({ accessRevokedMessage }),

  getActiveWorkspace: () => {
    const s = get();
    return s.workspaces.find((w) => w.id === s.activeWorkspaceId) ?? null;
  },

  getActiveRole: () => {
    const active = get().getActiveWorkspace();
    return active?.role ?? "owner";
  },

  resetForAccountChange: () =>
    set({
      accountId: null,
      profile: null,
      preferences: null,
      workspaces: [],
      activeWorkspaceId: null,
      members: [],
      invitations: [],
      notifications: [],
      activityLogs: [],
      usage: null,
      accessRevokedMessage: null,
    }),
}));
