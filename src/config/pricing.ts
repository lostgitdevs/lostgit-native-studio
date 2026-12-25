import type { PlanId } from "@/types";

// Illustrative pricing only. Replace with real plans before launch.
export interface Plan {
  id: PlanId;
  name: string;
  monthly: number | null;
  yearly: number | null;
  blurb: string;
  cta: string;
  highlight: boolean;
  features: string[];
}

export const plans: Plan[] = [
  { id: "free", name: "Free", monthly: 0, yearly: 0, blurb: "Explore the studio and build your first app.", cta: "Start building", highlight: false,
    features: ["2 projects", "Visual editor and drawing", "100 AI credits each month", "Browser preview", "Community support"] },
  { id: "pro", name: "Pro", monthly: 24, yearly: 19, blurb: "For solo builders shipping real apps.", cta: "Choose Pro", highlight: true,
    features: ["Unlimited projects", "2,000 AI credits each month", "Kotlin and Swift source export", "30 cloud builds each month", "GitHub sync", "Custom integrations"] },
  { id: "business", name: "Business", monthly: 79, yearly: 64, blurb: "For teams designing and releasing together.", cta: "Choose Business", highlight: false,
    features: ["Everything in Pro", "10,000 AI credits each month", "Roles and permissions", "Shared component libraries", "150 cloud builds each month", "Priority support"] },
  { id: "enterprise", name: "Enterprise", monthly: null, yearly: null, blurb: "Controls and support for larger organisations.", cta: "Contact sales", highlight: false,
    features: ["Everything in Business", "Single sign-on", "Audit log", "Bring your own AI provider", "Dedicated build capacity", "Custom terms"] },
];

export const comparison: { group: string; rows: { label: string; values: [string, string, string, string] }[] }[] = [
  { group: "Building", rows: [
    { label: "Projects", values: ["2", "Unlimited", "Unlimited", "Unlimited"] },
    { label: "Visual editor", values: ["Yes", "Yes", "Yes", "Yes"] },
    { label: "Draw to app", values: ["Yes", "Yes", "Yes", "Yes"] },
    { label: "Platform overrides", values: ["Yes", "Yes", "Yes", "Yes"] },
    { label: "Workflow nodes per app", values: ["25", "Unlimited", "Unlimited", "Unlimited"] },
  ] },
  { group: "AI and code", rows: [
    { label: "AI credits each month", values: ["100", "2,000", "10,000", "Custom"] },
    { label: "Source export", values: ["—", "Yes", "Yes", "Yes"] },
    { label: "GitHub sync", values: ["—", "Yes", "Yes", "Yes"] },
    { label: "Own AI provider keys", values: ["—", "—", "Yes", "Yes"] },
  ] },
  { group: "Team", rows: [
    { label: "Seats", values: ["1", "1", "Up to 20", "Custom"] },
    { label: "Roles and permissions", values: ["—", "—", "Yes", "Yes"] },
    { label: "Single sign-on", values: ["—", "—", "—", "Yes"] },
  ] },
];
