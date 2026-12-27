"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Archive,
  Copy,
  Download,
  ExternalLink,
  MoreVertical,
  Pencil,
  RotateCcw,
  Share2,
  Smartphone,
  Star,
  TabletSmartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { createProjectZipBlob } from "@/features/portability";
import { cn } from "@/lib/utils";
import { useProjectsStore } from "@/stores/projects-store";
import type { Project } from "@/types";
import { downloadBlob, timeAgo } from "@/utils/misc";

export function ProjectCard({
  project,
  view = "grid",
}: {
  project: Project;
  view?: "grid" | "list";
}) {
  const {
    toggleFavorite,
    duplicateProject,
    trashProject,
    restoreProject,
    deleteProjectPermanently,
    archiveProject,
    updateProject,
  } = useProjectsStore();

  const [renameOpen, setRenameOpen] = useState(false);
  const [newName, setNewName] = useState(project.name);

  const handleExport = () => {
    const blob = createProjectZipBlob(project);
    downloadBlob(`${project.name.toLowerCase().replace(/\s+/g, "-")}-lostgit.zip`, blob);
    toast.success("Downloaded validated LostGit project ZIP bundle");
  };

  const handleRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    updateProject(project.id, { name: newName.trim(), appName: newName.trim() });
    setRenameOpen(false);
    toast.success("Project renamed");
  };

  const statusTone =
    project.buildStatus === "success"
      ? "text-success border-success/30 bg-success/10"
      : project.buildStatus === "failed"
        ? "text-destructive border-destructive/30 bg-destructive/10"
        : project.buildStatus === "running"
          ? "text-info border-info/30 bg-info/10"
          : "text-muted-foreground border-border bg-subtle";

  const MenuBlock = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Project options">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 text-xs">
        <DropdownMenuItem asChild>
          <Link href={`/studio/${project.id}/design`}>
            <ExternalLink className="mr-2 h-3.5 w-3.5" /> Open in Studio
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setRenameOpen(true)}>
          <Pencil className="mr-2 h-3.5 w-3.5" /> Rename
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            duplicateProject(project.id);
            toast.success("Duplicated project");
          }}
        >
          <Copy className="mr-2 h-3.5 w-3.5" /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            const shareUrl =
              typeof window !== "undefined"
                ? `${window.location.origin}/studio/${project.id}/preview?share=collab`
                : `/studio/${project.id}/preview`;
            if (typeof navigator !== "undefined" && navigator.clipboard) {
              void navigator.clipboard.writeText(shareUrl);
            }
            toast.success(`Copied preview share URL for "${project.name}"`);
          }}
        >
          <Share2 className="mr-2 h-3.5 w-3.5" /> Share preview link
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExport}>
          <Download className="mr-2 h-3.5 w-3.5" /> Export sample ZIP
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            archiveProject(project.id);
            toast.info(project.archived ? "Unarchived project" : "Archived project");
          }}
        >
          <Archive className="mr-2 h-3.5 w-3.5" /> {project.archived ? "Unarchive" : "Archive"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {project.trashed ? (
          <>
            <DropdownMenuItem
              onClick={() => {
                restoreProject(project.id);
                toast.success("Restored project");
              }}
            >
              <RotateCcw className="mr-2 h-3.5 w-3.5" /> Restore
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => {
                deleteProjectPermanently(project.id);
                toast.success("Deleted permanently");
              }}
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete forever
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => {
              trashProject(project.id);
              toast.info("Moved to Trash");
            }}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" /> Move to Trash
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      {view === "list" ? (
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: project.app.theme.primary }} />
            <div className="min-w-0">
              <Link href={`/studio/${project.id}/design`} className="font-medium text-sm hover:text-primary truncate block">
                {project.name}
              </Link>
              <div className="text-[11px] font-mono text-muted-foreground truncate">
                {project.packageName} · {project.app.screens.length} screens
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Badge variant="outline" className={cn("text-[10px] font-mono capitalize hidden sm:inline-flex", statusTone)}>
              {project.buildStatus === "none" ? "draft" : project.buildStatus}
            </Badge>
            <span className="text-xs text-muted-foreground hidden md:inline">{timeAgo(project.updatedAt)}</span>
            <button
              type="button"
              onClick={() => toggleFavorite(project.id)}
              aria-label="Toggle favorite"
              className="text-muted-foreground hover:text-foreground"
            >
              <Star className={cn("h-4 w-4", project.favorite && "fill-warning text-warning")} />
            </button>
            {MenuBlock}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col justify-between hover:border-foreground/20 transition-colors">
          {/* App miniature preview banner */}
          <Link
            href={`/studio/${project.id}/design`}
            className="h-32 p-4 bg-subtle border-b border-border flex items-end justify-between relative dot-grid group"
          >
            <div
              className="w-24 h-24 rounded-t-xl border border-border bg-card p-2 shadow-sm translate-y-2 group-hover:translate-y-1 transition-transform"
            >
              <div className="h-2 w-10 rounded-full mb-2" style={{ backgroundColor: project.app.theme.primary }} />
              <div className="h-2 w-16 rounded bg-muted mb-1" />
              <div className="h-2 w-12 rounded bg-muted/70 mb-2" />
              <div className="h-5 rounded-md" style={{ backgroundColor: project.app.theme.primary, opacity: 0.85 }} />
            </div>

            <Badge variant="outline" className={cn("text-[10px] font-mono capitalize", statusTone)}>
              {project.buildStatus === "none" ? "draft" : project.buildStatus}
            </Badge>
          </Link>

          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={`/studio/${project.id}/design`} className="font-semibold text-sm hover:text-primary truncate block">
                  {project.name}
                </Link>
                <div className="text-[11px] font-mono text-muted-foreground truncate mt-0.5">
                  {project.backend} · {project.app.screens.length} screens
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleFavorite(project.id)}
                  aria-label="Toggle favorite"
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  <Star className={cn("h-4 w-4", project.favorite && "fill-warning text-warning")} />
                </button>
                {MenuBlock}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border">
              <div className="flex items-center gap-2">
                {project.platforms.includes("android") && <Smartphone className="h-3.5 w-3.5 text-android" />}
                {project.platforms.includes("ios") && <TabletSmartphone className="h-3.5 w-3.5 text-ios" />}
                <span>{project.collaborators.length} members</span>
              </div>
              <span>{timeAgo(project.updatedAt)}</span>
            </div>
          </div>
        </div>
      )}

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRename} className="space-y-4">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setRenameOpen(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
