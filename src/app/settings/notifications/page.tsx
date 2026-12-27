"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";

export default function SettingsNotificationsPage() {
  const [prefs, setPrefs] = useState({ builds: true, team: true, usage: true, digest: false });

  const toggle = (k: keyof typeof prefs) => {
    setPrefs((p) => ({ ...p, [k]: !p[k] }));
    toast.success("Notification preference updated");
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="text-sm text-muted-foreground">Configure workspace alert delivery across builds, reviews, and billing events.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {[
          { key: "builds" as const, title: "Build completions", desc: "Notify when Android/iOS build jobs finish or require attention." },
          { key: "team" as const, title: "Team activity", desc: "Invites, comments, and shared project changes." },
          { key: "usage" as const, title: "Usage thresholds", desc: "Alert at 75% and 90% of AI credit quotas." },
          { key: "digest" as const, title: "Weekly summary", desc: "Changelog and workspace summary." },
        ].map((item) => (
          <div key={item.key} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">{item.title}</div>
              <div className="text-xs text-muted-foreground">{item.desc}</div>
            </div>
            <Switch checked={prefs[item.key]} onCheckedChange={() => toggle(item.key)} />
          </div>
        ))}
      </div>
    </div>
  );
}
