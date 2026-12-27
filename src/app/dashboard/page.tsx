"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Sparkles, Upload } from "lucide-react";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { activity, subscription, userById } from "@/data/team";
import { templates } from "@/data/templates";
import { usePreferences } from "@/stores/preferences-store";
import { useProjectsStore } from "@/stores/projects-store";
import { useSession } from "@/stores/session-store";
import { timeAgo } from "@/utils/misc";

export default function DashboardHomePage() {
  const { name } = useSession();
  const { projects } = useProjectsStore();
  const { openCreate } = usePreferences();
  const [prompt, setPrompt] = useState("");

  const activeProjects = projects.filter((p) => !p.trashed);
  const favorites = activeProjects.filter((p) => p.favorite);

  const handlePromptStart = (e: React.FormEvent) => {
    e.preventDefault();
    openCreate(prompt || "Create a delivery mobile app with Supabase auth and Razorpay checkout");
  };

  return (
    <div className="space-y-8">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Welcome back, {name.split(" ")[0]}
          </h1>
          <p className="text-sm text-muted-foreground">
            Build native Android and iOS experiences from one shared schema.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => openCreate()} className="gap-2">
            <Upload className="h-4 w-4" /> Import project
          </Button>
          <Button onClick={() => openCreate()} className="gap-2">
            <Plus className="h-4 w-4" /> Create new project
          </Button>
        </div>
      </div>

      {/* Prompt starter */}
      <form
        onSubmit={handlePromptStart}
        className="rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-2 text-primary shrink-0">
          <Sparkles className="h-4 w-4" />
          <span className="text-xs font-mono uppercase">AI Quick Start</span>
        </div>
        <Input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe an app to scaffold (e.g., Fitness tracker with dark mode and Supabase sync)..."
          className="flex-1"
        />
        <Button type="submit" size="sm">Generate project</Button>
      </form>

      {/* Usage Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "AI credit allowance", used: subscription.aiCredits.used, limit: subscription.aiCredits.limit, unit: "" },
          { label: "Cloud builds", used: subscription.builds.used, limit: subscription.builds.limit, unit: "" },
          { label: "Storage used", used: subscription.storageGb.used, limit: subscription.storageGb.limit, unit: " GB" },
        ].map((m) => (
          <div key={m.label} className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{m.label}</span>
              <span className="font-mono font-medium">
                {m.used}{m.unit} / {m.limit}{m.unit}
              </span>
            </div>
            <Progress value={(m.used / m.limit) * 100} className="h-1.5" />
          </div>
        ))}
      </div>

      {/* Recent Projects */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Recent projects</h2>
          <Link href="/dashboard/projects" className="text-xs text-primary hover:underline">
            View all ({activeProjects.length})
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeProjects.slice(0, 6).map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      </div>

      {/* Favorites & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Recommended templates</h2>
            <Link href="/dashboard/templates" className="text-xs text-primary hover:underline">Browse marketplace</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {templates.slice(0, 4).map((t) => (
              <Link
                key={t.slug}
                href={`/templates/${t.slug}`}
                className="rounded-xl border border-border bg-card p-4 hover:border-foreground/20 transition-colors flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{t.name}</span>
                  <Badge variant="outline" className="text-[10px] font-mono">{t.category}</Badge>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{t.description}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-lg font-semibold tracking-tight">Recent activity ({favorites.length} favorites)</h2>
          <div className="rounded-2xl border border-border bg-card divide-y divide-border">
            {activity.map((a) => {
              const user = userById(a.who);
              return (
                <div key={a.id} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <span className="font-medium">{user.name}</span>{" "}
                    <span className="text-muted-foreground">{a.what}</span>{" "}
                    <span className="font-medium">{a.target}</span>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground shrink-0">{timeAgo(a.at)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
