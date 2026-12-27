"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Progress } from "@/components/ui/progress";
import { subscription, usageSeries } from "@/data/team";
import { useAuth } from "@/features/auth/AuthProvider";
import { useWorkspaceUsage } from "@/hooks/cloud/useCloudData";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { useProjectsStore } from "@/stores/projects-store";

export default function DashboardUsagePage() {
  const { user, cloudConfigured } = useAuth();
  const activeWorkspaceId = useCloudWorkspaceStore((s) => s.activeWorkspaceId);
  const localProjects = useProjectsStore((s) => s.projects);
  const usageQuery = useWorkspaceUsage(activeWorkspaceId);

  const cloudUsage = usageQuery.data;
  const projectsUsed = cloudConfigured && user && cloudUsage ? cloudUsage.projectCount : localProjects.filter((p) => !p.trashed).length;
  const storageMb = cloudConfigured && user && cloudUsage ? Number((cloudUsage.storageBytes / (1024 * 1024)).toFixed(2)) : subscription.storageGb.used * 1024;
  const membersUsed = cloudConfigured && user && cloudUsage ? cloudUsage.activeMemberCount : subscription.seats.used;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usage & Quotas</h1>
        <p className="text-sm text-muted-foreground">
          {cloudConfigured && user && cloudUsage
            ? "Database-tracked workspace projects, private storage bytes, and active seats (updated via PostgreSQL triggers)."
            : "Local workspace counts alongside illustrative SaaS entitlement targets."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active projects", used: projectsUsed, limit: 25, unit: "" },
          { label: "Private storage", used: storageMb, limit: 1024, unit: " MB" },
          { label: "Active seats", used: membersUsed, limit: subscription.seats.limit, unit: "" },
          { label: "AI credits (Phase 06)", used: subscription.aiCredits.used, limit: subscription.aiCredits.limit, unit: "" },
        ].map((q) => (
          <div key={q.label} className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">{q.label}</span>
              <span className="font-mono">{q.used}{q.unit} / {q.limit}{q.unit}</span>
            </div>
            <Progress value={Math.min(100, (q.used / q.limit) * 100)} className="h-1.5" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="eyebrow">Monthly resource trend (preview chart)</div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={usageSeries}>
              <XAxis dataKey="month" stroke="#71717A" fontSize={12} />
              <YAxis stroke="#71717A" fontSize={12} />
              <Tooltip />
              <Bar dataKey="credits" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
