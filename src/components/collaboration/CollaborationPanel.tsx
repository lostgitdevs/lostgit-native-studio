"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  GitBranch,
  Link2,
  Lock,
  MessageSquare,
  Send,
  Share2,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { assignCollaboratorColor } from "@/features/collaboration/presence/PresenceManager";
import type {
  ChatMessageRecord,
  CommentThreadRecord,
  DesignBranchRecord,
  ProjectRole,
} from "@/features/collaboration/types";
import { createBranchSafePlaceholder, performThreeWayMerge } from "@/features/collaboration/workspace/mergeHelper";
import { useEditorStore } from "@/stores/editor-store";

export function CollaborationPanel({ projectId }: { projectId: string }) {
  const app = useEditorStore((s) => s.app);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);

  const [threads, setThreads] = useState<CommentThreadRecord[]>([]);
  const [chat, setChat] = useState<ChatMessageRecord[]>([]);
  const [branches, setBranches] = useState<DesignBranchRecord[]>([]);
  const [commentText, setCommentText] = useState("");
  const [chatText, setChatText] = useState("");
  const [branchName, setBranchName] = useState("");
  const [shareRole, setShareRole] = useState<Exclude<ProjectRole, "owner" | "admin">>("commenter");
  const [shareLinkPreview, setShareLinkPreview] = useState<string | null>(null);
  const [followingUser, setFollowingUser] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);

  const currentUserId = "u_local_owner";
  const currentUserName = "Workspace Owner";

  const loadCollab = useCallback(async () => {
    try {
      const res = await fetch(`/api/collaboration?projectId=${encodeURIComponent(projectId)}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok: boolean;
        threads?: CommentThreadRecord[];
        chat?: ChatMessageRecord[];
        branches?: DesignBranchRecord[];
      };
      if (json.ok) {
        if (json.threads) setThreads(json.threads);
        if (json.chat) setChat(json.chat);
        if (json.branches) setBranches(json.branches);
      }
    } catch {
      // Non-fatal
    }
  }, [projectId]);

  useEffect(() => {
    loadCollab();
  }, [loadCollab]);

  const activeCollaborators = useMemo(
    () => [
      { userId: currentUserId, name: currentUserName, role: "owner", status: presenting ? "presenting" : "active", color: assignCollaboratorColor(currentUserId) },
    ],
    [presenting],
  );

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const targetId = selectedIds[0] ?? activeScreenId ?? projectId;
    const res = await fetch("/api/collaboration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "comment",
        projectId,
        authorId: currentUserId,
        authorName: currentUserName,
        authorRole: "owner",
        targetType: selectedIds[0] ? "component" : "screen",
        targetId,
        content: commentText.trim(),
      }),
    });
    if (res.ok) {
      setCommentText("");
      toast.success("Comment pinned");
      await loadCollab();
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const res = await fetch("/api/collaboration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "chat",
        projectId,
        authorId: currentUserId,
        authorName: currentUserName,
        role: "owner",
        message: chatText.trim(),
      }),
    });
    if (res.ok) {
      setChatText("");
      await loadCollab();
    }
  };

  const handleCreateShareLink = async () => {
    const res = await fetch("/api/collaboration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "share_link",
        projectId,
        createdBy: currentUserId,
        accessRole: shareRole,
        ttlHours: 72,
      }),
    });
    const json = (await res.json()) as { ok: boolean; tokenPreview?: string };
    if (json.ok && json.tokenPreview) {
      setShareLinkPreview(`https://builder.lostgit.com/preview/${projectId}?share=${json.tokenPreview}`);
      toast.success("Generated expiring guest share link (72h)");
    }
  };

  const handleCreateLocalBranch = () => {
    if (!app || !branchName.trim()) return;
    const br = createBranchSafePlaceholder(projectId, branchName.trim(), app, currentUserId);
    setBranches((prev) => [...prev, br]);
    setBranchName("");
    toast.success(`Created design branch "${br.name}"`);
  };

  return (
    <div className="w-full space-y-4">
      {/* Live Presence Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          {activeCollaborators.map((c) => (
            <div key={c.userId} className="flex items-center gap-1.5 text-xs">
              <span
                className="h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                style={{ backgroundColor: c.color }}
              >
                {c.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="font-medium">{c.name}</span>
              <Badge variant="outline" className="text-[9px] font-mono">{c.status}</Badge>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={presenting ? "default" : "outline"}
            className="h-7 text-xs gap-1"
            onClick={() => {
              setPresenting((p) => !p);
              toast.info(presenting ? "Exited presentation mode" : "Presentation mode active — participants follow your viewport.");
            }}
          >
            <Video className="h-3 w-3" /> {presenting ? "Presenting" : "Present"}
          </Button>
          {followingUser && (
            <Button size="sm" variant="secondary" className="h-7 text-xs gap-1" onClick={() => setFollowingUser(null)}>
              <Eye className="h-3 w-3" /> Stop Following
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="comments" className="space-y-3">
        <TabsList className="w-full grid grid-cols-4 h-8">
          <TabsTrigger value="comments" className="text-[11px] gap-1"><MessageSquare className="h-3 w-3" /> Comments ({threads.length})</TabsTrigger>
          <TabsTrigger value="chat" className="text-[11px]">Team Chat ({chat.length})</TabsTrigger>
          <TabsTrigger value="branches" className="text-[11px] gap-1"><GitBranch className="h-3 w-3" /> Branches ({branches.length})</TabsTrigger>
          <TabsTrigger value="share" className="text-[11px] gap-1"><Share2 className="h-3 w-3" /> Share</TabsTrigger>
        </TabsList>

        <TabsContent value="comments" className="space-y-3">
          <form onSubmit={handleAddComment} className="flex gap-1.5">
            <Input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={`Comment on ${selectedIds[0] ?? "screen"} (@mention)...`}
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" className="h-8 text-xs"><Send className="h-3 w-3" /></Button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto thin-scroll">
            {threads.map((t) => (
              <div key={t.id} className="rounded-lg border border-border bg-card p-2.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">{t.targetType}:{t.targetId}</span>
                  <Badge variant={t.status === "resolved" ? "secondary" : "default"} className="text-[9px]">
                    {t.status}
                  </Badge>
                </div>
                {t.messages.map((m) => (
                  <p key={m.id} className="text-xs"><span className="font-semibold">{m.authorName}:</span> {m.content}</p>
                ))}
                {t.status === "open" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[10px] gap-1"
                    onClick={async () => {
                      await fetch("/api/collaboration", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "resolve_thread", threadId: t.id, userId: currentUserId, role: "owner" }),
                      });
                      await loadCollab();
                    }}
                  >
                    <CheckCircle2 className="h-3 w-3" /> Resolve
                  </Button>
                )}
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="chat" className="space-y-3">
          <div className="space-y-2 max-h-56 overflow-y-auto thin-scroll rounded-lg border border-border bg-surface p-2.5">
            {chat.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Project chat messages stay isolated inside your workspace and are never sent to AI providers.</p>
            ) : (
              chat.map((c) => (
                <div key={c.id} className="text-xs">
                  <span className="font-semibold">{c.authorName}: </span>
                  <span>{c.message}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-1.5">
            <Input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Message team (@HomeScreen)..." className="h-8 text-xs" />
            <Button type="submit" size="sm" className="h-8 text-xs"><Send className="h-3 w-3" /></Button>
          </form>
        </TabsContent>

        <TabsContent value="branches" className="space-y-3">
          <div className="flex gap-1.5">
            <Input value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="e.g. checkout-redesign" className="h-8 text-xs font-mono" />
            <Button size="sm" className="h-8 text-xs" onClick={handleCreateLocalBranch}>Branch</Button>
          </div>
          {branches.map((br) => (
            <div key={br.id} className="rounded-lg border border-border bg-card p-2.5 text-xs flex items-center justify-between">
              <div>
                <div className="font-mono font-semibold">{br.name}</div>
                <div className="text-[10px] text-muted-foreground">Base r{br.baseRevision} · {br.status}</div>
              </div>
              {app && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[10px]"
                  onClick={() => {
                    const preview = performThreeWayMerge(br.baseSnapshot, app, br.headSnapshot);
                    toast.info(`Merge preview: ${preview.conflicts.length} conflict(s), ${preview.appliedFromBranch.length} change(s)`);
                  }}
                >
                  Preview Merge
                </Button>
              )}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="share" className="space-y-3">
          <div className="flex gap-2 items-center">
            <select
              value={shareRole}
              onChange={(e) => setShareRole(e.target.value as Exclude<ProjectRole, "owner" | "admin">)}
              className="flex-1 h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="commenter">Commenter (View + Comment)</option>
              <option value="viewer">Viewer (Read-only)</option>
              <option value="guest">Guest Reviewer (Time-limited)</option>
              <option value="editor">Editor (Full Design Edit)</option>
            </select>
            <Button size="sm" className="h-8 text-xs gap-1" onClick={handleCreateShareLink}>
              <Link2 className="h-3 w-3" /> Create Link
            </Button>
          </div>
          {shareLinkPreview && (
            <div className="rounded-lg border border-border bg-surface p-2 text-[10px] font-mono break-all">
              {shareLinkPreview}
            </div>
          )}
          <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-1">
            <Lock className="h-3 w-3 text-primary" /> Share links store only SHA-256 digests and respect workspace seat entitlements.
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
