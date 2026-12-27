"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Box,
  FolderKanban,
  LayoutDashboard,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { componentDefs } from "@/config/components";
import { docsArticles } from "@/data/marketing";
import { useEditorStore } from "@/stores/editor-store";
import { usePreferences } from "@/stores/preferences-store";
import { useProjectsStore } from "@/stores/projects-store";
import { useThemeStore } from "@/stores/theme-store";
import { isTypingTarget } from "@/utils/misc";

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const { commandOpen, setCommandOpen, openCreate } = usePreferences();
  const { projects } = useProjectsStore();
  const { setTheme } = useThemeStore();
  const { addComponent, setAiDrawerOpen } = useEditorStore();

  const inStudio = pathname?.startsWith("/studio/") ?? false;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (isTypingTarget(e.target) && !commandOpen) return;
        e.preventDefault();
        setCommandOpen(!commandOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, setCommandOpen]);

  const go = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
      <CommandInput placeholder="Search projects, pages, components, or docs..." />
      <CommandList>
        <CommandEmpty>No matching commands.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem
            onSelect={() => {
              setCommandOpen(false);
              openCreate();
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            <span>Create new project</span>
          </CommandItem>
          {inStudio && (
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                setAiDrawerOpen(true);
              }}
            >
              <Sparkles className="mr-2 h-4 w-4 text-primary" />
              <span>Open AI Assistant</span>
            </CommandItem>
          )}
          <CommandItem
            onSelect={() => {
              setTheme("dark");
              setCommandOpen(false);
            }}
          >
            <Moon className="mr-2 h-4 w-4" />
            <span>Switch to Dark theme</span>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              setTheme("light");
              setCommandOpen(false);
            }}
          >
            <Sun className="mr-2 h-4 w-4" />
            <span>Switch to Light theme</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Projects">
          {projects
            .filter((p) => !p.trashed)
            .slice(0, 6)
            .map((p) => (
              <CommandItem key={p.id} onSelect={() => go(`/studio/${p.id}/design`)}>
                <FolderKanban className="mr-2 h-4 w-4" />
                <span>{p.name}</span>
                <span className="ml-auto text-xs text-muted-foreground font-mono">{p.packageName}</span>
              </CommandItem>
            ))}
        </CommandGroup>

        {inStudio && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Add Component">
              {componentDefs.slice(0, 12).map((def) => {
                const Icon = def.icon;
                return (
                  <CommandItem
                    key={def.type}
                    onSelect={() => {
                      addComponent(def.type);
                      setCommandOpen(false);
                    }}
                  >
                    <Icon className="mr-2 h-4 w-4" />
                    <span>Add {def.label}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{def.category}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => go("/dashboard")}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            <span>Dashboard</span>
          </CommandItem>
          <CommandItem onSelect={() => go("/dashboard/templates")}>
            <Box className="mr-2 h-4 w-4" />
            <span>Template Marketplace</span>
          </CommandItem>
          <CommandItem onSelect={() => go("/settings/profile")}>
            <Settings className="mr-2 h-4 w-4" />
            <span>Account Settings</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Documentation">
          {docsArticles.map((doc) => (
            <CommandItem key={doc.slug} onSelect={() => go(`/docs/${doc.slug}`)}>
              <BookOpen className="mr-2 h-4 w-4" />
              <span>{doc.title}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
