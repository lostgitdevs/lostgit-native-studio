"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { templates } from "@/data/templates";
import { useProjectsStore } from "@/stores/projects-store";

export default function DashboardTemplatesPage() {
  const router = useRouter();
  const { createProject } = useProjectsStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Templates</h1>
        <p className="text-sm text-muted-foreground">Clone a ready-to-edit native application blueprint into your workspace.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map((t) => (
          <div key={t.slug} className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.spec.primary }} />
                <Badge variant="outline" className="text-[10px] font-mono">{t.category}</Badge>
              </div>
              <h2 className="font-semibold text-base">{t.name}</h2>
              <p className="text-xs text-muted-foreground">{t.description}</p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                const prj = createProject({ name: `${t.name} App`, templateSlug: t.slug, primary: t.spec.primary, mode: t.spec.mode });
                toast.success(`Created "${prj.name}"`);
                router.push(`/studio/${prj.id}/design`);
              }}
            >
              Use template
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
