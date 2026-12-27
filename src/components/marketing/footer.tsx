import Link from "next/link";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { site } from "@/config/site";

const columns = [
  {
    heading: "Product",
    links: [
      { label: "Features", href: "/features" },
      { label: "Solutions", href: "/solutions" },
      { label: "Templates", href: "/templates" },
      { label: "Showcase", href: "/showcase" },
      { label: "Integrations", href: "/integrations" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "Blog", href: "/blog" },
      { label: "Changelog", href: "/changelog" },
      { label: "Roadmap", href: "/roadmap" },
      { label: "Open Studio", href: "/dashboard" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About LostGit", href: "/about" },
      { label: "Enterprise", href: "/enterprise" },
      { label: "Contact", href: "/contact" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Refund Policy", href: "/refund-policy" },
      { label: "Security Architecture", href: "/security" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-subtle">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <BrandLogo showSubline />
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              {site.description}
            </p>
            <p className="text-xs font-mono text-faint">
              {site.phase}
            </p>
            <div className="pt-1 flex items-center gap-2">
              <ThemeToggle />
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
            {columns.map((col) => (
              <div key={col.heading} className="space-y-3">
                <div className="eyebrow">{col.heading}</div>
                <ul className="space-y-2">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link
                        href={l.href}
                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div>© {new Date().getFullYear()} {site.company}. All rights reserved.</div>
          <div className="font-mono">{site.domain}</div>
        </div>
      </div>
    </footer>
  );
}
