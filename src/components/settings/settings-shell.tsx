"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  Bell,
  Building2,
  Cpu,
  CreditCard,
  Key,
  Link2,
  Palette,
  Shield,
  Sparkles,
  User,
  UserCog,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const settingsLinks = [
  { href: "/settings/profile", label: "Profile", icon: User },
  { href: "/settings/account", label: "Account", icon: UserCog },
  { href: "/settings/appearance", label: "Appearance", icon: Palette },
  { href: "/settings/security", label: "Security", icon: Shield },
  { href: "/settings/notifications", label: "Notifications", icon: Bell },
  { href: "/settings/organization", label: "Organization", icon: Building2 },
  { href: "/settings/subscription", label: "Subscription", icon: Sparkles },
  { href: "/settings/billing", label: "Billing & invoices", icon: CreditCard },
  { href: "/settings/api-keys", label: "API keys", icon: Key },
  { href: "/settings/ai-providers", label: "AI providers", icon: Cpu },
  { href: "/settings/connected-accounts", label: "Connected accounts", icon: Link2 },
];

export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="h-14 px-4 sm:px-6 border-b border-border bg-surface flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandLogo variant="compact" href="/dashboard" />
          <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs">
            <Link href="/dashboard">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
          </Button>
        </div>
        <ThemeToggle compact />
      </header>

      <div className="flex-1 mx-auto max-w-6xl w-full px-4 sm:px-6 py-8 flex flex-col md:flex-row gap-8">
        <aside className="w-full md:w-56 shrink-0">
          <div className="eyebrow px-2.5 mb-2">Settings</div>
          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
            {settingsLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "px-2.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2.5 whitespace-nowrap transition-colors",
                    active ? "bg-hover text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-hover/60",
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
