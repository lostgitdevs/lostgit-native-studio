import type { ReactNode } from "react";
import { AnimationProvider } from "@/components/animations/AnimationProvider";
import { PageTransition } from "@/components/animations/PageTransition";
import { ScrollProgress } from "@/components/animations/ScrollProgress";
import { SmoothScrollProvider } from "@/components/animations/SmoothScrollProvider";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNavbar } from "@/components/marketing/navbar";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <AnimationProvider>
      <SmoothScrollProvider>
        <div className="min-h-screen flex flex-col bg-background text-foreground">
          <ScrollProgress />
          <MarketingNavbar />
          <main className="flex-1">
            <PageTransition mode="marketing">{children}</PageTransition>
          </main>
          <MarketingFooter />
        </div>
      </SmoothScrollProvider>
    </AnimationProvider>
  );
}
