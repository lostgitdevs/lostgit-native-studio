import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { AnimatedGradient } from "@/components/animations/AnimatedGradient";
import { EntranceIntro } from "@/components/animations/EntranceIntro";
import { MagneticButton } from "@/components/animations/MagneticButton";
import { TextReveal } from "@/components/animations/TextReveal";
import {
  AIDevelopmentSection,
  EcosystemSection,
  FeatureGridSection,
  FiveWaysSection,
  PlatformComparisonSection,
  PricingAndFaqSections,
  WorkflowAndCodeSections,
} from "@/components/marketing/landing-sections";
import { StorytellingSection } from "@/components/marketing/storytelling-section";
import { ProductShowcase } from "@/components/showcase/ProductShowcase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PlaygroundSection = dynamic(() => import("@/components/three/scenes/PlaygroundScene"));

export default function HomePage() {
  return (
    <div>
      <EntranceIntro />

      {/* Section 2 — Cinematic Hero */}
      <section data-section="hero" data-hero className="relative overflow-x-clip hero-wash">
        <AnimatedGradient />
        <div
          data-scene="hero-3d-layer"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 pt-16 sm:pt-24 pb-20">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <Badge variant="outline" className="px-3 py-1 text-xs font-mono bg-surface/80">
              Introducing visual native development
            </Badge>

            <TextReveal
              immediate
              className="headline text-4xl sm:text-6xl lg:text-[64px]"
              lines={[
                { text: "One Project." },
                { text: "Two Native Platforms." },
                { text: "Unlimited Possibilities.", highlight: true },
              ]}
            />

            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              Design, generate and build native Android and iOS applications with AI, visual tools and real code.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <MagneticButton>
                <Button size="lg" asChild className="group gap-2">
                  <Link href="/dashboard">
                    Start Building Free
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Button>
              </MagneticButton>
              <Button size="lg" variant="outline" asChild className="gap-2">
                <Link href="/studio/prj_atelier/design">
                  <Play className="h-3.5 w-3.5" />
                  Explore the Builder
                </Link>
              </Button>
            </div>
          </div>

          <ProductShowcase />
        </div>
      </section>

      <StorytellingSection />
      <PlaygroundSection />
      <EcosystemSection />
      <FiveWaysSection />
      <PlatformComparisonSection />
      <FeatureGridSection />
      <AIDevelopmentSection />
      <WorkflowAndCodeSections />
      <PricingAndFaqSections />
    </div>
  );
}
