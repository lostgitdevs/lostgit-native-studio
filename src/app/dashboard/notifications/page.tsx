"use client";

import { useState } from "react";
import { Activity, Bell, CheckCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { notifications as seedNotifications } from "@/data/team";
import { useAuth } from "@/features/auth/AuthProvider";
import { markAllNotificationsRead, markNotificationRead } from "@/features/workspaces/service";
import { useWorkspaceActivity } from "@/hooks/cloud/useCloudData";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { timeAgo } from "@/utils/misc";

export default function DashboardNotificationsPage() {
  const { user, cloudConfigured } = useAuth();
  const {
    notifications: cloudItems,
    activeWorkspaceId,
    markAllNotificationsReadLocal,
    markNotificationReadLocal,
  } = useCloudWorkspaceStore();
  const activityQuery = useWorkspaceActivity(activeWorkspaceId);
  const [demoItems, setDemoItems] = useState(seedNotifications);

  const usingCloud = cloudConfigured && Boolean(user);

  const handleMarkAll = async () => {
    if (usingCloud && user) {
      markAllNotificationsReadLocal();
      await markAllNotificationsRead(user.id);
    } else {
      setDemoItems((prev) => prev.map((n) => ({ ...n, unread: false })));
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" /> Notifications
            </h1>
            <p className="text-sm text-muted-foreground">
              {usingCloud
                ? "Workspace invitations, project restoration, and security alerts."
                : "Offline mode alerts preview."}
            </p>
          </div>
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => void handleMarkAll()}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-card divide-y divide-border">
          {usingCloud ? (
            cloudItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">No cloud notifications yet.</div>
            ) : (
              cloudItems.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.readAt) {
                      markNotificationReadLocal(n.id);
                      void markNotificationRead(n.id);
                    }
                  }}
                  className="w-full text-left p-4 flex items-start justify-between gap-4 hover:bg-hover/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.readAt && <span className="h-2 w-2 rounded-full bg-primary" />}
                      <span className="text-sm font-medium">{n.title}</span>
                      <Badge variant="outline" className="text-[10px] font-mono">{n.type}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground shrink-0">{timeAgo(n.createdAt)}</span>
                </button>
              ))
            )
          ) : (
            demoItems.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {n.unread && <span className="h-2 w-2 rounded-full bg-primary" />}
                    <span className="text-sm font-medium">{n.title}</span>
                    <Badge variant="outline" className="text-[10px] font-mono">{n.kind}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{n.body}</p>
                </div>
                <span className="text-[11px] font-mono text-muted-foreground shrink-0">{timeAgo(n.at)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {usingCloud && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold">Workspace Activity Audit Log</h2>
          </div>
          <div className="rounded-2xl border border-border bg-card divide-y divide-border">
            {(activityQuery.data ?? []).length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">No workspace activity recorded yet.</div>
            ) : (
              (activityQuery.data ?? []).map((log) => (
                <div key={log.id} className="p-3.5 flex items-center justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-medium font-mono">{log.action}</div>
                    <div className="text-muted-foreground">
                      {log.entityType} {log.entityId ? `· ${log.entityId.slice(0, 8)}` : ""}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">{timeAgo(log.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
