"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  FileJson,
  GitBranch,
  LayoutGrid,
  PenTool,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { aiProviders } from "@/data/ai";
import { templates } from "@/data/templates";
import { cn } from "@/lib/utils";
import { validateProjectExport } from "@/schemas/appSchema";
import { usePreferences } from "@/stores/preferences-store";
import { useProjectsStore } from "@/stores/projects-store";
import type { AppSchema, Platform } from "@/types";
import { slugify } from "@/utils/misc";

type EntryMethod = "scratch" | "ai" | "draw" | "screenshot" | "template" | "github" | "json";

const methods: { id: EntryMethod; label: string; blurb: string; icon: typeof Plus }[] = [
  { id: "scratch", label: "Start from scratch", blurb: "Clean dual-platform starter", icon: Plus },
  { id: "ai", label: "Generate with AI", blurb: "Prompt to editable screens", icon: Sparkles },
  { id: "draw", label: "Draw an application", blurb: "Sketch UI on canvas", icon: PenTool },
  { id: "screenshot", label: "Import screenshot", blurb: "Vision reconstruction agent", icon: Camera },
  { id: "template", label: "Use a template", blurb: "10 ready starter apps", icon: LayoutGrid },
  { id: "github", label: "Import from GitHub", blurb: "Repository URL import", icon: GitBranch },
  { id: "json", label: "Import application JSON", blurb: "Paste AppSchema v1", icon: FileJson },
];

const palettes = ["#8B5CF6", "#2563EB", "#059669", "#EA580C", "#E11D48", "#0891B2"];

export function CreateProjectModal() {
  const router = useRouter();
  const { createOpen, createPrompt, closeCreate } = usePreferences();
  const { createProject } = useProjectsStore();

  const [step, setStep] = useState<1 | 2>(1);
  const [method, setMethod] = useState<EntryMethod>("scratch");
  const [templateSlug, setTemplateSlug] = useState<string>(templates[0]?.slug ?? "atelier");
  const [aiInput, setAiInput] = useState("");
  const [jsonInput, setJsonInput] = useState("");
  const [githubUrl, setGithubUrl] = useState("https://github.com/lostgit-solutions/mobile-starter");

  const [name, setName] = useState("Pulse Commerce");
  const [appName, setAppName] = useState("Pulse");
  const [description, setDescription] = useState("Native Android & iOS experience generated from a shared schema.");
  const [packageName, setPackageName] = useState("com.lostgit.pulse");
  const [bundleId, setBundleId] = useState("com.lostgit.pulse");
  const [androidEnabled, setAndroidEnabled] = useState(true);
  const [iosEnabled, setIosEnabled] = useState(true);
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [primary, setPrimary] = useState("#8B5CF6");
  const [backend, setBackend] = useState("Supabase");
  const [aiProvider, setAiProvider] = useState(aiProviders[1]?.name ?? "Claude");

  useEffect(() => {
    if (createOpen && createPrompt) {
      setMethod("ai");
      setAiInput(createPrompt);
      setStep(2);
    }
  }, [createOpen, createPrompt]);

  const handleNameChange = (val: string) => {
    setName(val);
    setAppName(val.split(" ")[0] || val);
    const slug = slugify(val) || "app";
    setPackageName(`com.lostgit.${slug}`);
    setBundleId(`com.lostgit.${slug}`);
  };

  const handleCreate = () => {
    if (!name.trim()) {
      toast.error("Please enter a project name.");
      return;
    }

    let customApp: AppSchema | undefined;
    if (method === "json" && jsonInput.trim()) {
      try {
        const parsed = JSON.parse(jsonInput) as unknown;
        const checked = validateProjectExport(parsed);
        if (!checked.ok) {
          toast.error(`Invalid JSON schema: ${checked.error}`);
          return;
        }
        customApp = checked.app;
      } catch {
        toast.error("Malformed JSON syntax. Check commas and quotes before importing.");
        return;
      }
    }

    const platforms: Platform[] = [];
    if (androidEnabled) platforms.push("android");
    if (iosEnabled) platforms.push("ios");

    const project = createProject({
      name: name.trim(),
      appName: appName.trim() || name.trim(),
      description,
      packageName,
      bundleId,
      platforms: platforms.length > 0 ? platforms : ["android", "ios"],
      primary,
      mode,
      backend,
      aiProvider,
      templateSlug: method === "template" ? templateSlug : method === "ai" ? "tiffin" : undefined,
      customApp,
    });

    closeCreate();
    setStep(1);
    toast.success(`Created "${project.name}" workspace project`);
    router.push(method === "draw" ? `/studio/${project.id}/draw` : `/studio/${project.id}/design`);
  };

  return (
    <Dialog open={createOpen} onOpenChange={(o) => !o && closeCreate()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Create new application
            <Badge variant="outline" className="text-[10px] font-mono">
              Step {step} of 2
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Choose how you want to start, then configure native targets and design tokens.
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {methods.map((m) => {
                const Icon = m.icon;
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={cn(
                      "text-left p-3.5 rounded-xl border transition-colors flex flex-col gap-2",
                      active
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:bg-hover",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
                      {active && <Check className="h-3.5 w-3.5 text-primary" />}
                    </div>
                    <div>
                      <div className="text-sm font-medium">{m.label}</div>
                      <div className="text-xs text-muted-foreground">{m.blurb}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {method === "ai" && (
              <div className="space-y-2 rounded-xl border border-border bg-subtle p-3.5">
                <Label htmlFor="create-ai-prompt" className="text-xs">
                  Describe the app you want to scaffold
                </Label>
                <Textarea
                  id="create-ai-prompt"
                  rows={3}
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Create a food delivery app with authentication, restaurant listings, cart, Razorpay payments, and dark theme..."
                />
              </div>
            )}

            {method === "template" && (
              <div className="space-y-2 rounded-xl border border-border bg-subtle p-3.5">
                <Label className="text-xs">Select starter template</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto">
                  {templates.map((t) => (
                    <button
                      key={t.slug}
                      type="button"
                      onClick={() => {
                        setTemplateSlug(t.slug);
                        handleNameChange(`${t.name} App`);
                        setPrimary(t.spec.primary);
                        setMode(t.spec.mode);
                      }}
                      className={cn(
                        "p-2.5 rounded-lg border text-left text-xs transition-colors",
                        templateSlug === t.slug ? "border-primary bg-primary/10" : "border-border bg-card",
                      )}
                    >
                      <div className="font-medium truncate">{t.name}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{t.category}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {method === "github" && (
              <div className="space-y-2 rounded-xl border border-border bg-subtle p-3.5">
                <Label htmlFor="github-repo" className="text-xs">Repository URL</Label>
                <Input id="github-repo" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} />
              </div>
            )}

            {method === "json" && (
              <div className="space-y-2 rounded-xl border border-border bg-subtle p-3.5">
                <Label htmlFor="json-schema" className="text-xs">Paste AppSchema JSON</Label>
                <Textarea
                  id="json-schema"
                  rows={4}
                  className="font-mono text-xs"
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  placeholder='{"schemaVersion":1,"name":"MyApp","screens":[...]}'
                />
              </div>
            )}

            {method === "screenshot" && (
              <div className="rounded-xl border border-dashed border-border bg-subtle p-5 text-center text-xs text-muted-foreground">
                Upload a mobile UI screenshot or wireframe in the next step to simulate vision-to-component extraction.
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={closeCreate}>
                Cancel
              </Button>
              <Button onClick={() => setStep(2)}>Continue</Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 pt-2">
            <div className="md:col-span-3 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prj-name" className="text-xs">Project name</Label>
                  <Input id="prj-name" value={name} onChange={(e) => handleNameChange(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="app-name" className="text-xs">App display name</Label>
                  <Input id="app-name" value={appName} onChange={(e) => setAppName(e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prj-desc" className="text-xs">Description</Label>
                <Input id="prj-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pkg-name" className="text-xs font-mono">Android package name</Label>
                  <Input id="pkg-name" className="font-mono text-xs" value={packageName} onChange={(e) => setPackageName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bnd-id" className="text-xs font-mono">iOS bundle identifier</Label>
                  <Input id="bnd-id" className="font-mono text-xs" value={bundleId} onChange={(e) => setBundleId(e.target.value)} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 rounded-xl border border-border p-3 bg-subtle">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Switch checked={androidEnabled} onCheckedChange={setAndroidEnabled} />
                  Android (Kotlin)
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Switch checked={iosEnabled} onCheckedChange={setIosEnabled} />
                  iOS (Swift)
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Primary accent</Label>
                  <div className="flex items-center gap-2">
                    {palettes.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setPrimary(hex)}
                        className={cn(
                          "h-6 w-6 rounded-full border transition-transform",
                          primary === hex ? "scale-110 ring-2 ring-foreground" : "border-transparent",
                        )}
                        style={{ backgroundColor: hex }}
                        aria-label={`Color ${hex}`}
                      />
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">App theme</Label>
                  <div className="flex gap-2">
                    {(["dark", "light"] as const).map((m) => (
                      <Button
                        key={m}
                        type="button"
                        size="sm"
                        variant={mode === m ? "default" : "outline"}
                        className="flex-1 capitalize text-xs"
                        onClick={() => setMode(m)}
                      >
                        {m}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Backend preference</Label>
                  <div className="flex gap-1.5">
                    {["Supabase", "Firebase", "REST"].map((b) => (
                      <Button
                        key={b}
                        type="button"
                        size="sm"
                        variant={backend === b ? "secondary" : "ghost"}
                        className="text-xs px-2.5"
                        onClick={() => setBackend(b)}
                      >
                        {b}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">AI provider</Label>
                  <div className="flex gap-1.5">
                    {["Claude", "OpenAI", "Gemini"].map((a) => (
                      <Button
                        key={a}
                        type="button"
                        size="sm"
                        variant={aiProvider === a ? "secondary" : "ghost"}
                        className="text-xs px-2.5"
                        onClick={() => setAiProvider(a)}
                      >
                        {a}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Live design preview */}
            <div className="md:col-span-2 flex flex-col justify-between rounded-xl border border-border bg-subtle p-4">
              <div>
                <div className="eyebrow mb-3">Live theme preview</div>
                <div
                  className={cn(
                    "rounded-2xl border p-4 space-y-3",
                    mode === "dark" ? "bg-[#111114] text-zinc-100 border-zinc-800" : "bg-white text-zinc-900 border-zinc-200",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{appName || "App"}</span>
                    <span className="text-[10px] font-mono opacity-60">{backend}</span>
                  </div>
                  <div className="rounded-xl p-3 text-white" style={{ backgroundColor: primary }}>
                    <div className="text-xs font-semibold">Welcome screen</div>
                    <div className="text-[11px] opacity-85 mt-0.5">
                      {androidEnabled && iosEnabled ? "Android + iOS targets" : androidEnabled ? "Android only" : "iOS only"}
                    </div>
                  </div>
                  <div className="h-8 rounded-lg flex items-center justify-center text-xs font-medium text-white" style={{ backgroundColor: primary }}>
                    Get started
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-border">
                <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button size="sm" onClick={handleCreate}>
                  Open in Studio
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
