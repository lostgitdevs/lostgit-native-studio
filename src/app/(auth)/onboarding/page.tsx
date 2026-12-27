"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { saveUserPreferences, updateProfile } from "@/features/auth/service";
import { createTeamWorkspace } from "@/features/workspaces/service";
import { cn } from "@/lib/utils";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { useProjectsStore } from "@/stores/projects-store";
import { useSession } from "@/stores/session-store";
import type { Platform } from "@/types";

const roles = ["Developer", "Designer", "Founder", "Student", "Agency", "Product manager"];
const experienceLevels = ["No-code / visual builder", "Low-code + APIs", "Native Kotlin / Swift engineer", "Full-stack web developer"];
const appTypes = ["E-commerce", "Food delivery", "AI assistant", "SaaS companion", "Finance & ledger", "Social & chat"];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, cloudConfigured, refreshAccountContext } = useAuth();
  const { name, workspace, update } = useSession();
  const { createProject } = useProjectsStore();

  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(name);
  const [role, setRole] = useState("Developer");
  const [experience, setExperience] = useState(experienceLevels[1] ?? "");
  const [appType, setAppType] = useState(appTypes[0] ?? "E-commerce");
  const [platforms, setPlatforms] = useState<Platform[]>(["android", "ios"]);
  const [wsName, setWsName] = useState(workspace);
  const [projectName, setProjectName] = useState("My First Native App");
  const [saving, setSaving] = useState(false);

  const togglePlatform = (p: Platform) => {
    setPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p],
    );
  };

  const finish = async () => {
    setSaving(true);
    try {
      update({ name: fullName, role, workspace: wsName });
      if (cloudConfigured && user) {
        await updateProfile(user.id, {
          fullName: fullName.trim(),
          displayName: fullName.trim(),
          designation: role,
          onboardingCompleted: true,
        });

        const existingWs = useCloudWorkspaceStore.getState().workspaces;
        let targetWsId = existingWs[0]?.id ?? null;
        if (wsName.trim() && !existingWs.some((w) => w.name.toLowerCase() === wsName.trim().toLowerCase())) {
          const teamWs = await createTeamWorkspace(wsName.trim(), "Created during studio onboarding");
          targetWsId = teamWs.id;
        }

        await saveUserPreferences(user.id, {
          defaultPlatform: platforms.length === 2 ? "both" : (platforms[0] ?? "both"),
          lastWorkspaceId: targetWsId,
          editorPreferences: { experience, appType },
        });
        await refreshAccountContext();
      }

      const tplMap: Record<string, string> = {
        "E-commerce": "atelier",
        "Food delivery": "tiffin",
        "AI assistant": "oracle",
        "Finance & ledger": "ledger",
        "Social & chat": "parley",
      };
      const prj = createProject({
        name: projectName.trim() || "My First Native App",
        platforms,
        templateSlug: tplMap[appType],
      });
      toast.success(`Workspace "${wsName}" and project "${prj.name}" ready!`);
      router.push(`/studio/${prj.id}/design`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete onboarding.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Badge variant="outline" className="font-mono text-[10px]">
          Step {step} of 7
        </Badge>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span
              key={i}
              className={cn("h-1.5 w-5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")}
            />
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">Tell us about you</h1>
          <div className="space-y-1.5">
            <Label htmlFor="ob-name">Your name</Label>
            <Input id="ob-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">What is your primary role?</h1>
          <div className="grid grid-cols-2 gap-2">
            {roles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={cn(
                  "p-3 rounded-xl border text-left text-sm flex items-center justify-between",
                  role === r ? "border-primary bg-primary/10" : "border-border bg-card",
                )}
              >
                <span>{r}</span>
                {role === r && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">Development experience</h1>
          <div className="space-y-2">
            {experienceLevels.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setExperience(lvl)}
                className={cn(
                  "w-full p-3 rounded-xl border text-left text-sm flex items-center justify-between",
                  experience === lvl ? "border-primary bg-primary/10" : "border-border bg-card",
                )}
              >
                <span>{lvl}</span>
                {experience === lvl && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">What are you building first?</h1>
          <div className="grid grid-cols-2 gap-2">
            {appTypes.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setAppType(t)}
                className={cn(
                  "p-3 rounded-xl border text-left text-sm flex items-center justify-between",
                  appType === t ? "border-primary bg-primary/10" : "border-border bg-card",
                )}
              >
                <span>{t}</span>
                {appType === t && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">Choose target platforms</h1>
          <div className="grid grid-cols-2 gap-3">
            {(["android", "ios"] as const).map((p) => {
              const active = platforms.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={cn(
                    "p-4 rounded-xl border text-left space-y-1",
                    active ? "border-primary bg-primary/10" : "border-border bg-card",
                  )}
                >
                  <div className="font-semibold text-sm">{p === "android" ? "Android" : "iOS"}</div>
                  <div className="text-xs text-muted-foreground">
                    {p === "android" ? "Kotlin & Jetpack Compose" : "Swift & SwiftUI"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 6 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">Create your workspace</h1>
          <div className="space-y-1.5">
            <Label htmlFor="ob-ws">Workspace name</Label>
            <Input id="ob-ws" value={wsName} onChange={(e) => setWsName(e.target.value)} />
          </div>
        </div>
      )}

      {step === 7 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">Name your first project</h1>
          <div className="space-y-1.5">
            <Label htmlFor="ob-prj">Project name</Label>
            <Input id="ob-prj" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">
            We will scaffold a local <span className="font-medium text-foreground">{appType}</span> starter for{" "}
            <span className="font-mono">{platforms.join(" + ")}</span>.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-border">
        <Button variant="ghost" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>
          Back
        </Button>
        {step < 7 ? (
          <Button onClick={() => setStep((s) => Math.min(7, s + 1))}>Continue</Button>
        ) : (
          <Button onClick={() => void finish()} disabled={saving}>
            {saving ? "Provisioning..." : "Launch Studio →"}
          </Button>
        )}
      </div>
    </div>
  );
}
