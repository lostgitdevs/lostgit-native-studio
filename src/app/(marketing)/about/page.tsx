import Link from "next/link";
import { BrandLogo } from "@/components/common/brand-logo";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 py-16 space-y-8">
      <BrandLogo showSubline />
      <h1 className="headline text-4xl sm:text-5xl">Building the unified studio for native mobile software</h1>
      <p className="text-muted-foreground leading-relaxed">
        LostGit Studio is created by LostGit Solutions with a straightforward thesis: teams shouldn&apos;t have to choose between visual speed and genuine native Android and iOS experiences.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
          <div className="eyebrow">Architecture</div>
          <p className="text-sm text-muted-foreground">
            One shared JSON application schema feeds deterministic Jetpack Compose (Kotlin) and SwiftUI (Swift) generators.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
          <div className="eyebrow">Platform Capabilities</div>
          <p className="text-sm text-muted-foreground">
            Includes the visual editor, AI schema agents, Kotlin/Swift codegen, visual backend broker, cloud build orchestrator, test-mode billing, and Yjs multiplayer collaboration.
          </p>
        </div>
      </div>
      <Button asChild><Link href="/roadmap">View 12-phase roadmap</Link></Button>
    </section>
  );
}
