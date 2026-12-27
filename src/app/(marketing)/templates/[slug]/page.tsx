"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, Smartphone, TabletSmartphone } from "lucide-react";
import { toast } from "sonner";
import { MobileComponentRenderer } from "@/components/common/app-renderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { findTemplate, templateApp } from "@/data/templates";
import { cn } from "@/lib/utils";
import { useProjectsStore } from "@/stores/projects-store";
import type { Platform } from "@/types";

export default function TemplateDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";
  const tpl = findTemplate(slug);
  const app = templateApp(slug);
  const { createProject } = useProjectsStore();

  const [platform, setPlatform] = useState<Platform>("android");
  const [screenIdx, setScreenIdx] = useState(0);

  if (!tpl || !app) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold">Template not found</h1>
        <Button asChild><Link href="/templates">Back to templates</Link></Button>
      </section>
    );
  }

  const screen = app.screens[screenIdx] ?? app.screens[0];

  const handleUseTemplate = () => {
    const project = createProject({
      name: `${tpl.name} Starter`,
      templateSlug: tpl.slug,
      primary: tpl.spec.primary,
      mode: tpl.spec.mode,
    });
    toast.success(`Created project from ${tpl.name}`);
    router.push(`/studio/${project.id}/design`);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-8">
      <Link href="/templates" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All templates
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="outline">{tpl.category}</Badge>
              <Badge variant={tpl.premium ? "secondary" : "outline"}>{tpl.premium ? "Pro" : "Free"}</Badge>
            </div>
            <h1 className="headline text-4xl">{tpl.name}</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">{tpl.description}</p>
          </div>

          <div className="space-y-2">
            <div className="eyebrow">Included features</div>
            <ul className="space-y-2">
              {tpl.features.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm">
                  <Check className="h-4 w-4 text-success" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="eyebrow">Screens ({app.screens.length})</div>
            <div className="flex flex-wrap gap-2">
              {app.screens.map((s, idx) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant={idx === screenIdx ? "default" : "outline"}
                  onClick={() => setScreenIdx(idx)}
                >
                  {s.name}
                </Button>
              ))}
            </div>
          </div>

          <Button size="lg" className="w-full sm:w-auto" onClick={handleUseTemplate}>
            Use template in Studio
          </Button>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-border bg-subtle p-6 flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-1">
            <Button size="sm" variant={platform === "android" ? "default" : "ghost"} onClick={() => setPlatform("android")} className="gap-1.5 text-xs">
              <Smartphone className="h-3.5 w-3.5" /> Android
            </Button>
            <Button size="sm" variant={platform === "ios" ? "default" : "ghost"} onClick={() => setPlatform("ios")} className="gap-1.5 text-xs">
              <TabletSmartphone className="h-3.5 w-3.5" /> iOS
            </Button>
          </div>

          {screen && (
            <div
              className={cn(
                "w-[360px] h-[720px] max-w-full rounded-[28px] border-2 border-border overflow-hidden relative shadow-xl",
                app.theme.mode === "dark" ? "app-dark bg-[var(--app-bg)]" : "app-light bg-[var(--app-bg)]",
              )}
            >
              {screen.components.map((c) => (
                <div
                  key={c.id}
                  style={{
                    position: "absolute",
                    left: c.props.x,
                    top: c.props.y,
                    width: c.props.w,
                    height: c.props.h,
                  }}
                >
                  <MobileComponentRenderer component={c} platform={platform} primaryColor={app.theme.primary} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
