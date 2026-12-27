import type { ReactNode } from "react";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Badge } from "@/components/ui/badge";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background text-foreground">
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <BrandLogo showSubline />
          <ThemeToggle compact />
        </div>
        <div className="mx-auto w-full max-w-md py-10">{children}</div>
        <div className="text-xs text-muted-foreground font-mono">
          Supabase Auth PKCE &amp; local workspace fallback · Credentials handled securely on server
        </div>
      </div>

      <div className="hidden lg:flex flex-col justify-between p-12 border-l border-border bg-subtle dot-grid">
        <div className="flex items-center justify-between">
          <Badge variant="outline" className="font-mono text-[10px]">
            builder.lostgit.com
          </Badge>
          <span className="text-xs font-mono text-muted-foreground">AppSchema v1</span>
        </div>

        <div className="space-y-6 max-w-lg">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
              <span>shared/app.schema.json</span>
              <span className="text-primary">Android + iOS</span>
            </div>
            <pre className="text-xs font-mono leading-relaxed text-foreground overflow-x-auto">
{`{
  "id": "login_button",
  "type": "button",
  "props": { "text": "Sign in", "h": 52 },
  "overrides": {
    "android": { "radius": 12, "background": "#6750A4" },
    "ios": { "radius": 20, "background": "#007AFF" }
  }
}`}
            </pre>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">One Vision. Two Native Experiences.</h2>
            <p className="text-sm text-muted-foreground">
              Design screens visually, connect Supabase or Firebase workflows, and inspect deterministic Kotlin and Swift outputs.
            </p>
          </div>
        </div>

        <div className="text-xs text-muted-foreground">
          © LostGit Solutions
        </div>
      </div>
    </div>
  );
}
