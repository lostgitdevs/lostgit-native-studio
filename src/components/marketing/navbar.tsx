"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Boxes,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  FileCode,
  GitBranch,
  Layers,
  Menu,
  PenTool,
  Rocket,
  Shield,
  Sparkles,
  Workflow,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MegaItem {
  title: string;
  desc: string;
  href: string;
  icon: typeof Layers;
}

const megaMenus: Record<
  string,
  { cols: { heading: string; items: MegaItem[] }[]; featured: { title: string; desc: string; href: string } }
> = {
  Product: {
    cols: [
      {
        heading: "Creation Modes",
        items: [
          { title: "Visual Builder", desc: "Drag-and-drop 40+ native components", href: "/features", icon: Layers },
          { title: "Draw to App", desc: "Convert freehand sketches into screens", href: "/features", icon: PenTool },
          { title: "AI Studio", desc: "Multi-provider prompt-to-schema", href: "/features", icon: Sparkles },
          { title: "Native Code", desc: "Kotlin Compose & SwiftUI generation", href: "/features", icon: Code2 },
        ],
      },
      {
        heading: "Backend & Logic",
        items: [
          { title: "Workflow Builder", desc: "Visual logic nodes & branches", href: "/features", icon: Workflow },
          { title: "Database UI", desc: "Tables, RLS policies & storage", href: "/features", icon: Database },
          { title: "Cloud Builds", desc: "Android APK/AAB & iOS IPA pipeline", href: "/roadmap", icon: Rocket },
          { title: "Enterprise Security", desc: "BYOK gateway & workspace controls", href: "/enterprise", icon: Shield },
        ],
      },
    ],
    featured: {
      title: "One Vision. Two Native Experiences.",
      desc: "Inspect how a single shared JSON schema powers Material 3 and Apple HIG simultaneously.",
      href: "/studio/prj_atelier/design",
    },
  },
  Solutions: {
    cols: [
      {
        heading: "By Team",
        items: [
          { title: "Founders & Startups", desc: "Ship Android and iOS MVPs from one studio", href: "/solutions", icon: Rocket },
          { title: "Product Designers", desc: "Control platform overrides without handoffs", href: "/solutions", icon: Layers },
          { title: "Engineering Teams", desc: "Export clean Kotlin, Swift & GitHub PRs", href: "/solutions", icon: GitBranch },
          { title: "Enterprise", desc: "SSO, audit logs & private AI gateways", href: "/enterprise", icon: Shield },
        ],
      },
      {
        heading: "By Use Case",
        items: [
          { title: "E-Commerce & Delivery", desc: "Catalogs, carts, Razorpay & Stripe", href: "/templates/atelier", icon: Boxes },
          { title: "AI Mobile Assistants", desc: "Streaming chat & multimodal tools", href: "/templates/oracle", icon: Cpu },
        ],
      },
    ],
    featured: {
      title: "Explore interactive showcase",
      desc: "Browse sample dual-platform apps generated from the shared schema.",
      href: "/showcase",
    },
  },
  Resources: {
    cols: [
      {
        heading: "Learn",
        items: [
          { title: "Documentation", desc: "Guides for schema, overrides & codegen", href: "/docs", icon: BookOpen },
          { title: "Engineering Blog", desc: "Deep dives on native architecture", href: "/blog", icon: FileCode },
          { title: "Changelog", desc: "Recent studio releases", href: "/changelog", icon: Sparkles },
          { title: "Roadmap", desc: "12-phase path to cloud compilation", href: "/roadmap", icon: Rocket },
        ],
      },
    ],
    featured: {
      title: "Try the visual studio right now",
      desc: "Open a seeded project in your browser with local persistence.",
      href: "/dashboard",
    },
  },
};

export function MarketingNavbar() {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinkClass = (href: string) =>
    cn(
      "relative px-3 py-2 rounded-md text-sm font-medium transition-colors after:absolute after:bottom-1 after:left-3 after:right-3 after:h-[1.5px] after:bg-primary after:origin-left after:transition-transform after:duration-200",
      pathname === href
        ? "text-foreground after:scale-x-100"
        : "text-muted-foreground hover:text-foreground after:scale-x-0 hover:after:scale-x-100",
    );

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all duration-200",
        scrolled
          ? "border-b border-border/90 bg-background/90 backdrop-blur-md shadow-xs"
          : "border-b border-transparent bg-background/70 backdrop-blur-sm",
      )}
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div
        className={cn(
          "mx-auto max-w-7xl px-4 sm:px-6 flex items-center justify-between gap-4 transition-[height] duration-200",
          scrolled ? "h-14" : "h-16",
        )}
      >
        <BrandLogo variant="full" />

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {(["Product", "Solutions"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onMouseEnter={() => setOpenMenu(key)}
              onClick={() => setOpenMenu(openMenu === key ? null : key)}
              className={cn(
                "px-3 py-2 rounded-md text-sm font-medium inline-flex items-center gap-1 transition-colors",
                openMenu === key ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {key}
              <ChevronDown
                className={cn("h-3.5 w-3.5 opacity-70 transition-transform duration-200", openMenu === key && "rotate-180")}
              />
            </button>
          ))}
          <Link href="/templates" className={navLinkClass("/templates")}>
            Templates
          </Link>
          <Link href="/integrations" className={navLinkClass("/integrations")}>
            Integrations
          </Link>
          <button
            type="button"
            onMouseEnter={() => setOpenMenu("Resources")}
            onClick={() => setOpenMenu(openMenu === "Resources" ? null : "Resources")}
            className={cn(
              "px-3 py-2 rounded-md text-sm font-medium inline-flex items-center gap-1 transition-colors",
              openMenu === "Resources" ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Resources
            <ChevronDown
              className={cn("h-3.5 w-3.5 opacity-70 transition-transform duration-200", openMenu === "Resources" && "rotate-180")}
            />
          </button>
          <Link href="/pricing" className={navLinkClass("/pricing")}>
            Pricing
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button size="sm" asChild className="hidden sm:inline-flex transition-transform active:scale-[0.98]">
            <Link href="/dashboard">Start building</Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            <span className="relative h-5 w-5 flex items-center justify-center">
              <Menu className={cn("h-5 w-5 absolute transition-all duration-200", mobileOpen ? "opacity-0 rotate-90" : "opacity-100 rotate-0")} />
              <X className={cn("h-5 w-5 absolute transition-all duration-200", mobileOpen ? "opacity-100 rotate-0" : "opacity-0 -rotate-90")} />
            </span>
          </Button>
        </div>
      </div>

      {/* Desktop Mega Menu */}
      {openMenu && megaMenus[openMenu] && (
        <div className="hidden lg:block border-t border-border bg-surface/95 backdrop-blur-md animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="mx-auto max-w-7xl px-6 py-6 grid grid-cols-12 gap-6">
            <div className="col-span-8 grid grid-cols-2 gap-6">
              {megaMenus[openMenu].cols.map((col) => (
                <div key={col.heading}>
                  <div className="eyebrow mb-3">{col.heading}</div>
                  <div className="space-y-1">
                    {col.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="group flex items-start gap-3 p-2.5 rounded-lg hover:bg-hover transition-colors"
                        >
                          <span className="h-8 w-8 rounded-md border border-border bg-elevated flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                            <Icon className="h-4 w-4 text-primary" />
                          </span>
                          <span>
                            <span className="block text-sm font-medium text-foreground">{item.title}</span>
                            <span className="block text-xs text-muted-foreground">{item.desc}</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="col-span-4 rounded-xl border border-border bg-elevated p-5 flex flex-col justify-between">
              <div>
                <div className="eyebrow mb-2">Featured</div>
                <div className="text-base font-semibold tracking-tight">{megaMenus[openMenu].featured.title}</div>
                <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                  {megaMenus[openMenu].featured.desc}
                </p>
              </div>
              <Button size="sm" variant="outline" className="mt-4 w-fit" asChild>
                <Link href={megaMenus[openMenu].featured.href} onClick={() => setOpenMenu(null)}>
                  Explore →
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-border bg-background px-4 py-4 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
          {[
            { label: "Features", href: "/features" },
            { label: "Solutions", href: "/solutions" },
            { label: "Templates", href: "/templates" },
            { label: "Integrations", href: "/integrations" },
            { label: "Pricing", href: "/pricing" },
            { label: "Documentation", href: "/docs" },
            { label: "Changelog", href: "/changelog" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-foreground hover:bg-hover"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-border flex gap-2">
            <Button variant="outline" className="flex-1" asChild>
              <Link href="/login" onClick={() => setMobileOpen(false)}>Sign in</Link>
            </Button>
            <Button className="flex-1" asChild>
              <Link href="/dashboard" onClick={() => setMobileOpen(false)}>Start building</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
