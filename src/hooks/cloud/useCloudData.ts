"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { listCloudProjectAssets } from "@/features/assets/service";
import { CloudProjectRepository } from "@/features/projects/repositories/ProjectRepository";
import { listProjectVersions } from "@/features/versions/service";
import {
  fetchNotifications,
  fetchUserWorkspaces,
  fetchWorkspaceActivity,
  fetchWorkspaceInvitations,
  fetchWorkspaceMembers,
  fetchWorkspaceUsage,
} from "@/features/workspaces/service";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";

const cloudRepo = new CloudProjectRepository();

export const cloudQueryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  workspaces: (userId: string) => ["workspaces", userId] as const,
  workspaceMembers: (workspaceId: string) => ["workspace-members", workspaceId] as const,
  workspaceInvitations: (workspaceId: string) => ["workspace-invitations", workspaceId] as const,
  projects: (workspaceId: string) => ["projects", workspaceId] as const,
  projectDocument: (projectId: string, rev?: number) => ["project-document", projectId, rev ?? 0] as const,
  projectVersions: (projectId: string) => ["project-versions", projectId] as const,
  projectAssets: (projectId: string) => ["project-assets", projectId] as const,
  notifications: (userId: string) => ["notifications", userId] as const,
  activity: (workspaceId: string) => ["workspace-activity", workspaceId] as const,
  usage: (workspaceId: string) => ["workspace-usage", workspaceId] as const,
};

export function useCurrentProfile() {
  return useAuth().profile;
}

export function useWorkspaces() {
  const { user, cloudConfigured } = useAuth();
  const workspaces = useCloudWorkspaceStore((s) => s.workspaces);
  const query = useQuery({
    queryKey: cloudQueryKeys.workspaces(user?.id ?? "guest"),
    queryFn: () => fetchUserWorkspaces(user!.id),
    enabled: Boolean(user && cloudConfigured),
  });
  return { ...query, data: query.data ?? workspaces };
}

export function useWorkspaceMembers(workspaceId: string | null) {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.workspaceMembers(workspaceId ?? "none"),
    queryFn: () => fetchWorkspaceMembers(workspaceId!),
    enabled: Boolean(user && cloudConfigured && workspaceId),
  });
}

export function useWorkspaceInvitations(workspaceId: string | null) {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.workspaceInvitations(workspaceId ?? "none"),
    queryFn: () => fetchWorkspaceInvitations(workspaceId!),
    enabled: Boolean(user && cloudConfigured && workspaceId),
  });
}

export function useProjects(workspaceId: string | null) {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.projects(workspaceId ?? "local"),
    queryFn: () => cloudRepo.listProjects(workspaceId ?? undefined),
    enabled: Boolean(user && cloudConfigured && workspaceId),
  });
}

export function useProjectVersions(projectId: string) {
  return useQuery({
    queryKey: cloudQueryKeys.projectVersions(projectId),
    queryFn: () => listProjectVersions(projectId),
    enabled: Boolean(projectId),
  });
}

export function useProjectAssets(projectId: string) {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.projectAssets(projectId),
    queryFn: () => listCloudProjectAssets(projectId),
    enabled: Boolean(user && cloudConfigured && projectId),
  });
}

export function useNotifications() {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.notifications(user?.id ?? "guest"),
    queryFn: () => fetchNotifications(user!.id),
    enabled: Boolean(user && cloudConfigured),
  });
}

export function useWorkspaceActivity(workspaceId: string | null) {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.activity(workspaceId ?? "none"),
    queryFn: () => fetchWorkspaceActivity(workspaceId!),
    enabled: Boolean(user && cloudConfigured && workspaceId),
  });
}

export function useWorkspaceUsage(workspaceId: string | null) {
  const { user, cloudConfigured } = useAuth();
  return useQuery({
    queryKey: cloudQueryKeys.usage(workspaceId ?? "none"),
    queryFn: () => fetchWorkspaceUsage(workspaceId!),
    enabled: Boolean(user && cloudConfigured && workspaceId),
  });
}
