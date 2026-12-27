"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/AuthProvider";
import { studioDb } from "@/lib/storage/db";
import { useSession } from "@/stores/session-store";

export default function SettingsAccountPage() {
  const router = useRouter();
  const { user, cloudConfigured, logout } = useAuth();
  const { email, workspace } = useSession();

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        <p className="text-sm text-muted-foreground">Session management, account switching, and local IndexedDB cache maintenance.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Signed in email</span>
          <span className="font-mono">{user?.email ?? email}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Authentication mode</span>
          <span className="font-mono">{cloudConfigured && user ? "Supabase Cloud" : "Local Offline"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Active workspace</span>
          <span className="font-medium">{workspace}</span>
        </div>
        <div className="pt-4 border-t border-border flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              localStorage.removeItem("lostgit-projects");
              if (studioDb) {
                void studioDb.syncQueue.clear();
              }
              toast.info("Cleared local project cache & pending sync queue.");
            }}
          >
            Clear local device cache
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              void logout("local").then(() => {
                toast.success("Signed out and cleared active memory cache.");
                router.push("/login");
              });
            }}
          >
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
