"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell,
  BookOpen,
  Box,
  Clock,
  Command,
  FolderKanban,
  Hammer,
  HelpCircle,
  Home,
  ImageIcon,
  LayoutTemplate,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Settings,
  Share2,
  Star,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { PageTransition } from "@/components/animations/PageTransition";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { notifications as seedNotifications, subscription } from "@/data/team";
import { useAuth } from "@/features/auth/AuthProvider";
import { saveUserPreferences } from "@/features/auth/service";
import { createTeamWorkspace, fetchUserWorkspaces } from "@/features/workspaces/service";
import { cn } from "@/lib/utils";
import { useCloudWorkspaceStore } from "@/stores/cloud-workspace-store";
import { usePreferences } from "@/stores/preferences-store";
import { useSession } from "@/stores/session-store";
import { initials } from "@/utils/misc";

const navItems = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/dashboard/projects", label: "Projects", icon: FolderKanban },
  { href: "/dashboard/recent", label: "Recent", icon: Clock },
  { href: "/dashboard/favorites", label: "Favorites", icon: Star },
  { href: "/dashboard/shared", label: "Shared with me", icon: Share2 },
  { href: "/dashboard/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/dashboard/components", label: "Components", icon: Box },
  { href: "/dashboard/assets", label: "Assets", icon: ImageIcon },
  { href: "/dashboard/integrations", label: "Integrations", icon: Plug },
  { href: "/dashboard/builds", label: "Build history", icon: Hammer },
  { href: "/dashboard/usage", label: "Usage", icon: TrendingUp },
  { href: "/dashboard/team", label: "Team", icon: Users },
  { href: "/dashboard/trash", label: "Trash", icon: Trash2 },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { sidebarCollapsed, setSidebarCollapsed, setCommandOpen } = usePreferences();
  const { name, workspace } = useSession();
  const { user, cloudConfigured } = useAuth();
  const {
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    setWorkspaces,
    notifications: cloudNotifications,
    accessRevokedMessage,
    setAccessRevokedMessage,
    getActiveWorkspace,
  } = useCloudWorkspaceStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeWs = getActiveWorkspace();
  const activeWsName = activeWs?.name ?? workspace;
  const activeRole = activeWs?.role ?? "owner";
  const unreadCount =
    cloudConfigured && user
      ? cloudNotifications.filter((n) => !n.readAt).length
      : seedNotifications.filter((n) => n.unread).length;
  const pageTitle = navItems.find((n) => n.href === pathname)?.label ?? "Dashboard";

  const handleCreateTeamWs = async () => {
    const wsName = window.prompt("New team workspace name:");
    if (!wsName?.trim() || !user) return;
    try {
      const created = await createTeamWorkspace(wsName.trim());
      const list = await fetchUserWorkspaces(user.id);
      setWorkspaces(list, created.id);
      useSession.getState().update({ workspace: created.name, role: created.role });
    } catch {
      // handled cleanly by empty state
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-3 border-b border-border flex items-center justify-between gap-2">
        <BrandLogo variant={sidebarCollapsed ? "icon" : "compact"} href="/dashboard" />
        <Button
          variant="ghost"
          size="icon"
          className="hidden lg:inline-flex h-7 w-7"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label="Toggle sidebar"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      {!sidebarCollapsed && (
        <div className="px-3 py-2.5 border-b border-border">
          {cloudConfigured && user && workspaces.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="w-full text-left rounded-lg border border-border bg-card hover:bg-hover/60 px-2.5 py-2 flex items-center justify-between transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{activeWsName}</div>
                    <div className="text-[10px] font-mono text-muted-foreground capitalize">
                      {activeWs?.workspaceType ?? "personal"} · {activeRole}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono shrink-0">Switch</Badge>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56 text-xs">
                <DropdownMenuLabel className="text-[11px] font-mono text-muted-foreground">
                  Workspaces
                </DropdownMenuLabel>
                {workspaces.map((ws) => (
                  <DropdownMenuItem
                    key={ws.id}
                    onClick={() => {
                      setActiveWorkspaceId(ws.id);
                      useSession.getState().update({ workspace: ws.name, role: ws.role });
                      void saveUserPreferences(user.id, { lastWorkspaceId: ws.id });
                    }}
                    className="flex items-center justify-between"
                  >
                    <span className="truncate">{ws.name}</span>
                    <Badge variant={ws.id === activeWorkspaceId ? "default" : "outline"} className="text-[9px] font-mono">
                      {ws.role}
                    </Badge>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleCreateTeamWs()}>
                  + Create team workspace
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="rounded-lg border border-border bg-card px-2.5 py-2 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">{activeWsName}</div>
                <div className="text-[10px] font-mono text-muted-foreground">Local offline workspace</div>
              </div>
              <Badge variant="outline" className="text-[10px] font-mono">LOCAL</Badge>
            </div>
          )}
        </div>
      )}

      <nav className="flex-1 overflow-y-auto thin-scroll p-2 space-y-0.5" aria-label="Dashboard navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors",
                active
                  ? "bg-hover text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-hover/60",
              )}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="p-2 border-t border-border space-y-1">
        {!sidebarCollapsed && (
          <div className="px-2.5 py-2 rounded-lg border border-border bg-card space-y-1.5 mb-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">AI credit allowance</span>
              <span className="font-mono">
                {subscription.aiCredits.used}/{subscription.aiCredits.limit}
              </span>
            </div>
            <Progress value={(subscription.aiCredits.used / subscription.aiCredits.limit) * 100} className="h-1.5" />
          </div>
        )}
        <Link href="/docs" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-hover/60">
          <BookOpen className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Documentation</span>}
        </Link>
        <Link href="/contact" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-hover/60">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Help & support</span>}
        </Link>
        <Link href="/settings/profile" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-hover/60">
          <Settings className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Settings</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col border-r border-border bg-sidebar shrink-0 transition-[width] duration-200",
          sidebarCollapsed ? "w-16" : "w-60",
        )}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-sidebar border-r border-border h-full relative">
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-3 h-7 w-7"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </Button>
            {SidebarContent}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 sm:px-6 border-b border-border bg-background/85 backdrop-blur flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-8 w-8"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 text-xs text-muted-foreground truncate">
              <Link href="/dashboard" className="hover:text-foreground hidden sm:inline">
                {activeWsName}
              </Link>
              <span className="hidden sm:inline">/</span>
              <span className="font-medium text-foreground truncate">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:flex items-center gap-2 h-8 px-3 rounded-lg border border-border bg-subtle text-xs text-muted-foreground hover:text-foreground"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Search or run command...</span>
              <kbd className="ml-2 px-1.5 py-0.5 rounded bg-background border border-border font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>

            <Button variant="ghost" size="icon" className="relative h-8 w-8" asChild>
              <Link href="/dashboard/notifications" aria-label="Notifications">
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary" />
                )}
              </Link>
            </Button>

            <ThemeToggle compact />

            <Link
              href="/settings/profile"
              className="h-8 w-8 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-xs font-semibold text-primary"
              title={name}
            >
              {initials(name)}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {accessRevokedMessage && (
            <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs flex items-center justify-between gap-3">
              <span>{accessRevokedMessage}</span>
              <Button size="sm" variant="ghost" className="h-6 text-[11px]" onClick={() => setAccessRevokedMessage(null)}>
                Dismiss
              </Button>
            </div>
          )}
          <PageTransition mode="dashboard">{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
