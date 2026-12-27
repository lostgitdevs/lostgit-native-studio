import Link from "next/link";
import { FeatureGridSection, FiveWaysSection, PlatformComparisonSection } from "@/components/marketing/landing-sections";
import { Button } from "@/components/ui/button";

export default function FeaturesPage() {
  return (
    <div>
      <section data-section="features-hero" className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-8">
        <div className="max-w-2xl space-y-4">
          <div className="eyebrow">Platform capabilities</div>
          <h1 className="headline text-4xl sm:text-5xl">Design visually. Build natively. Ship everywhere.</h1>
          <p className="text-muted-foreground text-base">
            LostGit Studio combines drag-and-drop UI composition, freehand sketch conversion, node workflows, visual databases, and deterministic Kotlin/Swift code generation.
          </p>
          <div className="flex gap-3 pt-2">
            <Button asChild><Link href="/studio/prj_atelier/design">Open live editor</Link></Button>
            <Button variant="outline" asChild><Link href="/docs">Read documentation</Link></Button>
          </div>
        </div>
      </section>
      <FiveWaysSection />
      <PlatformComparisonSection />
      <FeatureGridSection />
    </div>
  );
}
