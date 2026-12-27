import { CommercialPricingExperience } from "@/components/billing/commercial-pricing";
import { PricingAndFaqSections } from "@/components/marketing/landing-sections";

export default function PricingPage() {
  return (
    <div>
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-16">
        <div className="max-w-2xl space-y-3">
          <div className="eyebrow">Plans & Credits</div>
          <h1 className="headline text-4xl sm:text-5xl">Commercial plans in INR and USD</h1>
          <p className="text-muted-foreground">
            Server-verified subscriptions, AI & build credit wallets, and multi-workspace entitlements (Test Mode active).
          </p>
        </div>
      </section>
      <CommercialPricingExperience />
      <PricingAndFaqSections />
    </div>
  );
}
