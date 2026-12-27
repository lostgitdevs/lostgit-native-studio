"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Camera,
  Check,
  Cloud,
  Code2,
  Database,
  GitBranch,
  Layers,
  MousePointerClick,
  PenTool,
  Rocket,
  Smartphone,
  Sparkles,
  TabletSmartphone,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { AnimatedBorder } from "@/components/animations/AnimatedBorder";
import { AnimatedCounter } from "@/components/animations/AnimatedCounter";
import { Reveal } from "@/components/animations/Reveal";
import { SpotlightCard } from "@/components/animations/SpotlightCard";
import { StaggerReveal } from "@/components/animations/StaggerReveal";
import { TiltCard } from "@/components/animations/TiltCard";
import { PlatformComparison } from "@/components/showcase/PlatformComparison";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { comparison, plans } from "@/config/pricing";
import { faqs } from "@/data/marketing";
import { templates } from "@/data/templates";
import { cn } from "@/lib/utils";

const ecosystem = [
  { name: "Android", cat: "Native", status: "available" as const, role: "Material Design 3 target" },
  { name: "iOS", cat: "Native", status: "available" as const, role: "Apple HIG target" },
  { name: "Kotlin", cat: "Native", status: "demo" as const, role: "Jetpack Compose generator" },
  { name: "Swift", cat: "Native", status: "demo" as const, role: "SwiftUI generator" },
  { name: "Supabase", cat: "Backend", status: "demo" as const, role: "PostgreSQL, Auth & Storage" },
  { name: "Firebase", cat: "Backend", status: "demo" as const, role: "Firestore, FCM & Auth" },
  { name: "PostgreSQL", cat: "Backend", status: "upcoming" as const, role: "Secured API proxy" },
  { name: "REST / GraphQL", cat: "Backend", status: "available" as const, role: "Typed HTTP & schema bindings" },
  { name: "OpenAI", cat: "AI", status: "demo" as const, role: "Prompt & vision gateway" },
  { name: "Claude", cat: "AI", status: "demo" as const, role: "Native code synthesis" },
  { name: "Gemini", cat: "AI", status: "demo" as const, role: "Multimodal sketch parser" },
  { name: "Stripe & Razorpay", cat: "Commerce", status: "demo" as const, role: "Native checkout sheets" },
  { name: "GitHub", cat: "DevOps", status: "demo" as const, role: "Two-way repository sync" },
  { name: "Jetpack Compose", cat: "Native", status: "demo" as const, role: "Declarative Android UI" },
  { name: "SwiftUI", cat: "Native", status: "demo" as const, role: "Declarative iOS UI" },
];

export function EcosystemSection() {
  const [cat, setCat] = useState("All");
  const [hovered, setHovered] = useState<(typeof ecosystem)[number]>(ecosystem[0]!);

  const visible = ecosystem.filter((item) => (cat === "All" ? true : item.cat === cat));

  return (
    <section data-section="ecosystem" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
      <Reveal>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="eyebrow mb-2">Interactive technology network</div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              LostGit Studio at the center of your mobile stack
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["All", "Native", "Backend", "AI", "Commerce", "DevOps"].map((c) => (
              <Button
                key={c}
                size="sm"
                variant={cat === c ? "default" : "outline"}
                className="h-7 text-xs"
                onClick={() => setCat(c)}
              >
                {c}
              </Button>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* SVG Network Hub */}
        <div className="lg:col-span-5 rounded-2xl border border-border bg-card p-6 flex flex-col items-center justify-center relative overflow-hidden">
          <svg viewBox="0 0 320 240" className="w-full max-w-[320px] h-auto" aria-hidden="true">
            <g className="stroke-border" strokeWidth="1.2">
              <line x1="160" y1="120" x2="52" y2="48" strokeDasharray="4 4" />
              <line x1="160" y1="120" x2="268" y2="48" strokeDasharray="4 4" />
              <line x1="160" y1="120" x2="46" y2="188" strokeDasharray="4 4" />
              <line x1="160" y1="120" x2="274" y2="188" strokeDasharray="4 4" />
            </g>
            {/* Animated pulse dots */}
            <circle r="3" fill="#8B5CF6">
              <animateMotion dur="2.6s" repeatCount="indefinite" path="M160,120 L52,48" />
            </circle>
            <circle r="3" fill="#60A5FA">
              <animateMotion dur="2.9s" repeatCount="indefinite" path="M160,120 L268,48" />
            </circle>
            <circle r="3" fill="#22C55E">
              <animateMotion dur="3.1s" repeatCount="indefinite" path="M160,120 L46,188" />
            </circle>
            <circle r="3" fill="#8B5CF6">
              <animateMotion dur="2.4s" repeatCount="indefinite" path="M160,120 L274,188" />
            </circle>

            {/* Satellite nodes */}
            {[
              { x: 52, y: 48, label: "Kotlin / Swift" },
              { x: 268, y: 48, label: "Supabase / FB" },
              { x: 46, y: 188, label: "AI Agents" },
              { x: 274, y: 188, label: "GitHub / Pay" },
            ].map((node) => (
              <g key={node.label}>
                <rect x={node.x - 42} y={node.y - 16} width="84" height="32" rx="10" className="fill-elevated stroke-border" />
                <text x={node.x} y={node.y + 4} textAnchor="middle" className="fill-foreground text-[9px] font-mono">
                  {node.label}
                </text>
              </g>
            ))}

            {/* Center hub */}
            <rect x="108" y="96" width="104" height="48" rx="14" className="fill-surface stroke-primary" strokeWidth="1.5" />
            <text x="160" y="124" textAnchor="middle" className="fill-foreground text-[11px] font-semibold">
              LostGit Studio
            </text>
          </svg>

          <div className="mt-3 w-full rounded-xl border border-border bg-subtle p-3 text-xs flex items-center justify-between">
            <div>
              <div className="font-semibold">{hovered.name}</div>
              <div className="text-muted-foreground">{hovered.role}</div>
            </div>
            <Badge variant="outline" className="text-[10px] font-mono capitalize">
              {hovered.status}
            </Badge>
          </div>
        </div>

        {/* Interactive grid */}
        <StaggerReveal className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {visible.map((item) => (
            <button
              key={item.name}
              type="button"
              data-stagger-item
              onMouseEnter={() => setHovered(item)}
              onFocus={() => setHovered(item)}
              className={cn(
                "text-left rounded-xl border bg-card p-3.5 flex flex-col justify-between gap-2.5 transition-all hover:-translate-y-0.5",
                hovered.name === item.name ? "border-primary/60" : "border-border hover:border-foreground/20",
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold text-xs truncate">{item.name}</span>
                <Badge
                  variant={item.status === "available" ? "default" : "outline"}
                  className="text-[9px] font-mono capitalize shrink-0"
                >
                  {item.status}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground line-clamp-1">{item.role}</p>
            </button>
          ))}
        </StaggerReveal>
      </div>
    </section>
  );
}

const fiveWays = [
  {
    id: "prompt",
    label: "Prompt to App",
    icon: Sparkles,
    title: "Describe your app in plain language",
    desc: "Generate screens, navigation routes, theme tokens, and database table definitions into a reviewable schema diff.",
    previewTitle: 'Prompt: "Food delivery app with Razorpay and dark theme"',
    items: ["Home discovery screen", "Restaurant menu & cart", "Order tracking map", "Supabase tables + RLS"],
  },
  {
    id: "dnd",
    label: "Drag and Drop",
    icon: MousePointerClick,
    title: "Precision visual composition",
    desc: "Drag 40+ mobile components onto live Android and iOS device frames with grid snapping and alignment guides.",
    previewTitle: "40 components across Basic, Layout, Forms, Navigation & Advanced",
    items: ["Snap-to-grid & edge guides", "Resizable properties inspector", "Shared / Android / iOS scopes", "Undo & redo history"],
  },
  {
    id: "draw",
    label: "Draw to App",
    icon: PenTool,
    title: "Sketch with mouse, touch, or stylus",
    desc: "Draw rough rectangles, avatars, buttons, and menu icons on the Konva canvas and convert them into editable components.",
    previewTitle: "Shape recognition + simulated AI layout mapping",
    items: ["Freehand pencil & marker", "Geometric shapes & arrows", "Convert to editable screen", "Open directly in Design mode"],
  },
  {
    id: "screenshot",
    label: "Screenshot to App",
    icon: Camera,
    title: "Turn UI screenshots into living layouts",
    desc: "Upload wireframes or reference screens to extract structured components, spacing, and color tokens.",
    previewTitle: "Vision parsing -> structured AppSchema nodes",
    items: ["Layout & hierarchy extraction", "Editable typography & colors", "Platform override suggestions", "Zero static image lock-in"],
  },
  {
    id: "code",
    label: "Code to App",
    icon: Code2,
    title: "Inspect and edit native Kotlin & Swift",
    desc: "Explore deterministic Jetpack Compose, SwiftUI, and shared JSON files inside the built-in Monaco workspace.",
    previewTitle: "Jetpack Compose + SwiftUI + AppSchema JSON",
    items: ["Multi-tab Monaco editor", "Side-by-side platform diff", "File tree explorer", "Download sample ZIP projects"],
  },
];

export function FiveWaysSection() {
  return (
    <section data-section="five-ways" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
      <Reveal>
        <div className="max-w-2xl mb-10">
          <div className="eyebrow mb-2">Five ways to build</div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Start with a prompt, a sketch, or source code
          </h2>
          <p className="mt-3 text-muted-foreground text-sm sm:text-base">
            Every workflow feeds the exact same typed application schema so nothing is discarded when you switch tools.
          </p>
        </div>
      </Reveal>

      <Tabs defaultValue="prompt" className="space-y-6">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-elevated p-1">
          {fiveWays.map((w) => {
            const Icon = w.icon;
            return (
              <TabsTrigger key={w.id} value={w.id} className="gap-2 text-xs sm:text-sm py-2 px-3">
                <Icon className="h-3.5 w-3.5" />
                {w.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {fiveWays.map((w) => {
          const Icon = w.icon;
          return (
            <TabsContent key={w.id} value={w.id} className="animate-in fade-in duration-200">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
                <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                  <div>
                    <div className="h-10 w-10 rounded-xl border border-border bg-elevated flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold tracking-tight">{w.title}</h3>
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{w.desc}</p>
                  </div>
                  <ul className="space-y-2">
                    {w.items.map((pt) => (
                      <li key={pt} className="flex items-center gap-2 text-xs sm:text-sm">
                        <Check className="h-4 w-4 text-success shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-border bg-background p-5 dot-grid flex flex-col justify-between min-h-[260px]">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <span className="text-xs font-mono text-muted-foreground">{w.previewTitle}</span>
                    <Badge variant="outline" className="text-[10px] font-mono">Demo</Badge>
                  </div>
                  <div className="my-auto py-6 grid grid-cols-2 gap-3">
                    {w.items.map((pt, idx) => (
                      <div key={pt} className="rounded-lg border border-border bg-surface p-3">
                        <div className="text-[10px] font-mono text-faint">0{idx + 1}</div>
                        <div className="text-xs font-medium mt-1">{pt}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" asChild>
                      <Link href="/studio/prj_atelier/design">Try in Studio →</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}

export function PlatformComparisonSection() {
  return <PlatformComparison />;
}

const featureItems = [
  { title: "AI Application Generator", desc: "Turn prompts into multi-screen schema diffs.", icon: Sparkles, span: "lg:col-span-5", demo: "Prompt -> 4 screens" },
  { title: "Visual Drag-and-Drop Builder", desc: "40+ components with snap guides & live properties.", icon: Layers, span: "lg:col-span-7", demo: "Snap 8px · 360×720" },
  { title: "Freehand Drawing", desc: "Convert Konva sketches into editable UI trees.", icon: PenTool, span: "lg:col-span-4", demo: "Stroke -> Component" },
  { title: "Screenshot to Application", desc: "Extract structured layouts from reference screens.", icon: Camera, span: "lg:col-span-4", demo: "Image -> JSON" },
  { title: "Native Android Development", desc: "Material 3 components targeting Jetpack Compose.", icon: Smartphone, span: "lg:col-span-4", demo: "Kotlin · Compose" },
  { title: "Native iOS Development", desc: "Apple HIG controls targeting SwiftUI.", icon: TabletSmartphone, span: "lg:col-span-4", demo: "Swift · SwiftUI" },
  { title: "Visual Logic Builder", desc: "Node graphs for auth, conditions, and routing.", icon: Workflow, span: "lg:col-span-4", demo: "Trigger -> Branch" },
  { title: "Database & API Integration", desc: "Tables, RLS policies, REST & GraphQL bindings.", icon: Database, span: "lg:col-span-4", demo: "Supabase · Postgres" },
  { title: "Code Editor & Native Export", desc: "Monaco IDE with split Kotlin/Swift comparison & ZIP.", icon: Code2, span: "lg:col-span-6", demo: "Export ZIP" },
  { title: "Cloud Compilation & Publishing", desc: "Gradle/Xcode source archives locally & Android/macOS runner orchestration.", icon: Cloud, span: "lg:col-span-3", demo: "APK · AAB · IPA" },
  { title: "Real-time Collaboration", desc: "Shared libraries, version snapshots & team roles.", icon: Users, span: "lg:col-span-3", demo: "Snapshots" },
];

export function FeatureGridSection() {
  return (
    <section data-section="features" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
      <Reveal>
        <div className="max-w-2xl mb-10">
          <div className="eyebrow mb-2">Interactive capabilities</div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Every surface of native mobile engineering in one workspace
          </h2>
        </div>
      </Reveal>

      <StaggerReveal className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        {featureItems.map((f) => {
          const Icon = f.icon;
          return (
            <TiltCard key={f.title} className={f.span} maxTilt={3.5}>
              <SpotlightCard className="h-full">
                <div data-stagger-item className="p-6 h-full flex flex-col justify-between gap-5">
                  <div className="flex items-center justify-between">
                    <div className="h-9 w-9 rounded-lg border border-border bg-elevated flex items-center justify-center">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-subtle border border-border text-muted-foreground">
                      {f.demo}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-tight">{f.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              </SpotlightCard>
            </TiltCard>
          );
        })}
      </StaggerReveal>
    </section>
  );
}

export function AIDevelopmentSection() {
  const [provider, setProvider] = useState<"Claude" | "OpenAI" | "Gemini" | "Antigravity">("Claude");

  return (
    <section data-section="ai-demo" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
      <Reveal>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="eyebrow">AI development</div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              Review structured changes before they touch your screens
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Switch between OpenAI, Claude, Gemini, or Google Antigravity agents. Proposals inspect screen context and output validated schema patches.
            </p>
            <div className="flex flex-wrap gap-2">
              {(["Claude", "OpenAI", "Gemini", "Antigravity"] as const).map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant={provider === p ? "default" : "outline"}
                  onClick={() => setProvider(p)}
                  className="text-xs"
                >
                  {p}
                </Button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-elevated flex items-center justify-between text-xs">
              <span className="font-mono">{provider} · Structured Schema Proposal</span>
              <Badge variant="outline" className="text-[10px] font-mono">Validated</Badge>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-xl border border-border bg-subtle p-3 text-xs">
                <span className="text-muted-foreground">Prompt:</span>{" "}
                &ldquo;Add Razorpay checkout on Android and Apple Pay on iOS for the Order screen.&rdquo;
              </div>
              <div className="rounded-xl border border-border bg-background p-3.5 font-mono text-xs space-y-1 overflow-x-auto">
                <div className="text-muted-foreground">  &quot;id&quot;: &quot;checkout_cta&quot;,</div>
                <div className="text-success">+ &quot;overrides&quot;: &#123;</div>
                <div className="text-success">+   &quot;android&quot;: &#123; &quot;text&quot;: &quot;Pay via Razorpay&quot;, &quot;radius&quot;: 12 &#125;,</div>
                <div className="text-success">+   &quot;ios&quot;: &#123; &quot;text&quot;: &quot;Apple Pay&quot;, &quot;radius&quot;: 20 &#125;</div>
                <div className="text-success">+ &#125;</div>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function WorkflowAndCodeSections() {
  const [codeTab, setCodeTab] = useState<"kotlin" | "swift" | "json">("kotlin");

  const snippets: Record<typeof codeTab, string> = {
    kotlin: `@Composable
fun LoginButton(onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth().height(52.dp),
        shape = RoundedCornerShape(12.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color(0xFF6750A4)
        ),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 4.dp)
    ) {
        Text("Login")
    }
}`,
    swift: `struct LoginButton: View {
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text("Login")
                .fontWeight(.semibold)
                .frame(maxWidth: .infinity)
                .frame(height: 52)
                .background(Color.blue)
                .foregroundStyle(.white)
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }
    }
}`,
    json: `{
  "id": "login_button",
  "type": "button",
  "props": { "text": "Login", "h": 52 },
  "overrides": {
    "android": { "background": "#6750A4", "radius": 12 },
    "ios": { "background": "#007AFF", "radius": 20 }
  },
  "actions": {
    "onClick": { "type": "workflow", "workflowId": "wf_login" }
  }
}`,
  };

  return (
    <>
      <section data-section="workflows" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
        <Reveal>
          <div className="max-w-2xl mb-10">
            <div className="eyebrow mb-2">Workflow automation</div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              Connect triggers, auth checks, and database queries visually
            </h2>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 dot-grid overflow-x-auto">
            <div className="min-w-[680px] flex items-center justify-between gap-3">
              {[
                { title: "Login tapped", cat: "Trigger", color: "border-primary/60" },
                { title: "Validate input", cat: "Condition", color: "border-warning/60" },
                { title: "Supabase signIn", cat: "Auth", color: "border-info/60" },
                { title: "Load profile", cat: "Database", color: "border-success/60" },
                { title: "Open Home", cat: "Navigation", color: "border-border" },
              ].map((node, idx, arr) => (
                <div key={node.title} className="flex items-center gap-3 flex-1">
                  <div className={cn("w-full rounded-xl border bg-surface p-3.5 shadow-xs", node.color)}>
                    <div className="text-[10px] font-mono text-faint uppercase">{node.cat}</div>
                    <div className="text-xs font-semibold mt-1">{node.title}</div>
                  </div>
                  {idx < arr.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      <section data-section="templates" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="eyebrow mb-2">Template marketplace</div>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                Start from ten complete native app blueprints
              </h2>
            </div>
            <Button variant="outline" asChild>
              <Link href="/templates">Browse all templates →</Link>
            </Button>
          </div>
        </Reveal>

        <StaggerReveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {templates.slice(0, 4).map((tpl) => (
            <Link
              key={tpl.slug}
              href={`/templates/${tpl.slug}`}
              data-stagger-item
              className="group rounded-2xl border border-border bg-card p-5 hover:border-foreground/25 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: tpl.spec.primary }} />
                  <Badge variant="outline" className="text-[10px] font-mono">{tpl.category}</Badge>
                </div>
                <div>
                  <h3 className="font-semibold text-base group-hover:text-primary transition-colors">{tpl.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{tpl.description}</p>
                </div>
              </div>
              <div className="text-xs font-mono text-muted-foreground">
                {tpl.features.length} included modules →
              </div>
            </Link>
          ))}
        </StaggerReveal>
      </section>

      <section data-section="developer" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
        <Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="eyebrow">Developer experience</div>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                Deterministic Kotlin, Swift, and shared JSON
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Inspect every screen as readable Jetpack Compose, SwiftUI, or raw AppSchema JSON. Export sample source bundles or sync to GitHub.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/studio/prj_atelier/code">Open Code Workspace</Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/docs/native-code-export">Read codegen docs</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2.5 border-b border-border bg-elevated flex items-center justify-between">
                <div className="flex gap-1">
                  {(["kotlin", "swift", "json"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCodeTab(t)}
                      className={cn(
                        "px-3 py-1 rounded-md text-xs font-mono capitalize transition-colors",
                        codeTab === t ? "bg-background text-foreground border border-border" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t === "json" ? "JSON" : t}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5" /> main
                </span>
              </div>
              <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto text-foreground">
                <code>{snippets[codeTab]}</code>
              </pre>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

export function PricingAndFaqSections() {
  const [yearly, setYearly] = useState(true);

  return (
    <>
      <section data-section="pricing" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="eyebrow mb-2">Pricing (illustrative)</div>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                Start free, scale when you ship
              </h2>
            </div>

            <div className="inline-flex rounded-xl border border-border bg-elevated p-1 self-start">
              <button
                type="button"
                onClick={() => setYearly(false)}
                className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition-colors", !yearly && "bg-background shadow-xs")}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setYearly(true)}
                className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition-colors", yearly && "bg-background shadow-xs")}
              >
                Yearly (save 20%)
              </button>
            </div>
          </div>
        </Reveal>

        <StaggerReveal className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const price = yearly ? plan.yearly : plan.monthly;
            return (
              <AnimatedBorder key={plan.id} active={plan.highlight}>
                <div data-stagger-item className="p-6 h-full flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-base">{plan.name}</h3>
                      {plan.highlight && <Badge className="text-[10px]">Popular</Badge>}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-semibold tracking-tight">
                        {price === null ? "Custom" : <AnimatedCounter value={price} prefix="$" />}
                      </span>
                      {price !== null && <span className="text-xs text-muted-foreground">/mo</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">{plan.blurb}</p>
                    <ul className="space-y-2 pt-2 border-t border-border">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-xs">
                          <Check className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button variant={plan.highlight ? "default" : "outline"} className="w-full" asChild>
                    <Link href={plan.id === "enterprise" ? "/enterprise" : "/signup"}>{plan.cta}</Link>
                  </Button>
                </div>
              </AnimatedBorder>
            );
          })}
        </StaggerReveal>

        <div className="mt-10 rounded-2xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-elevated">
                <th className="p-3.5 font-medium">Comparison</th>
                {plans.map((p) => (
                  <th key={p.id} className="p-3.5 font-medium">{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.flatMap((group) => [
                <tr key={group.group} className="border-b border-border bg-subtle">
                  <td colSpan={5} className="px-3.5 py-2 eyebrow">{group.group}</td>
                </tr>,
                ...group.rows.map((r) => (
                  <tr key={r.label} className="border-b border-border last:border-none">
                    <td className="p-3.5 text-muted-foreground">{r.label}</td>
                    {r.values.map((v, idx) => (
                      <td key={idx} className="p-3.5 font-mono">{v}</td>
                    ))}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </section>

      <section data-section="faq" className="mx-auto max-w-4xl px-4 sm:px-6 py-20 border-t border-border">
        <Reveal>
          <div className="text-center mb-10">
            <div className="eyebrow mb-2">FAQ</div>
            <h2 className="text-3xl font-semibold tracking-tight">Common questions</h2>
          </div>

          <Accordion type="single" collapsible className="space-y-2">
            {faqs.map((item, idx) => (
              <AccordionItem key={item.q} value={`faq-${idx}`} className="rounded-xl border border-border bg-card px-4">
                <AccordionTrigger className="text-sm font-medium text-left hover:no-underline">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </section>

      <section data-section="final-cta" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-border">
        <Reveal>
          <div className="rounded-3xl border border-border bg-surface p-8 sm:p-14 text-center hero-wash">
            <div className="eyebrow mb-3">LostGit Studio · by LostGit Solutions</div>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-2xl mx-auto">
              Your next application starts here.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
              Explore the visual builder, sketch screens on canvas, inspect deterministic Kotlin and Swift output, and organize your app data in one workspace.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/dashboard">Open LostGit Studio</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/templates">Explore templates</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
