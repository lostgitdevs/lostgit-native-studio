"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProjectsStore } from "@/stores/projects-store";

export default function StudioProjectSettingsPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "";
  const { projects, updateProject } = useProjectsStore();
  const project = projects.find((p) => p.id === projectId);

  const [name, setName] = useState(project?.name ?? "");
  const [pkg, setPkg] = useState(project?.packageName ?? "");
  const [bnd, setBnd] = useState(project?.bundleId ?? "");
  const [desc, setDesc] = useState(project?.description ?? "");
  const [versionName, setVersionName] = useState("1.0.0");
  const [buildNumber, setBuildNumber] = useState("1");
  const [minSdk, setMinSdk] = useState("26");
  const [targetSdk, setTargetSdk] = useState("35");
  const [iosTarget, setIosTarget] = useState("17.0");

  if (!project) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProject(project.id, { name, appName: name, packageName: pkg, bundleId: bnd, description: desc });
    toast.success("Native project & codegen settings saved");
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-3xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Project & Native Codegen Settings</h1>
        <p className="text-sm text-muted-foreground">Configure Android Gradle/SDK targets, iOS Bundle & deployment settings.</p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs">Application display name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Description</Label>
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-mono">Android applicationId / package</Label>
            <Input value={pkg} onChange={(e) => setPkg(e.target.value)} className="font-mono text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-mono">iOS CFBundleIdentifier</Label>
            <Input value={bnd} onChange={(e) => setBnd(e.target.value)} className="font-mono text-xs" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-mono">Version</Label>
            <Input value={versionName} onChange={(e) => setVersionName(e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-mono">Build #</Label>
            <Input value={buildNumber} onChange={(e) => setBuildNumber(e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-mono">Android minSdk</Label>
            <Input value={minSdk} onChange={(e) => setMinSdk(e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-mono">targetSdk</Label>
            <Input value={targetSdk} onChange={(e) => setTargetSdk(e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-mono">iOS target</Label>
            <Input value={iosTarget} onChange={(e) => setIosTarget(e.target.value)} className="h-8 text-xs font-mono" />
          </div>
        </div>
        <Button type="submit">Save native settings</Button>
      </form>
    </div>
  );
}
