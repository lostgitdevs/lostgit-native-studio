"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { updatePassword } from "@/features/auth/service";
import { passwordUpdateSchema } from "@/features/auth/validation";

export default function SettingsSecurityPage() {
  const { user, cloudConfigured, logout } = useAuth();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updating, setUpdating] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordUpdateSchema.safeParse({ password: newPassword, confirmPassword });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid password.");
      return;
    }
    if (!cloudConfigured || !user) {
      toast.info("Password change requires an active cloud Supabase session.");
      return;
    }
    setUpdating(true);
    try {
      await updatePassword(parsed.data.password);
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated securely.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Password update failed.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security</h1>
        <p className="text-sm text-muted-foreground">Password management, email verification status, and active session controls.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 flex items-center justify-between gap-4">
        <div>
          <div className="font-semibold text-sm">Email verification status</div>
          <div className="text-xs text-muted-foreground font-mono">{user?.email ?? "Offline local account"}</div>
        </div>
        <Badge variant="outline" className="text-[11px] font-mono">
          {user?.email_confirmed_at ? "Verified" : cloudConfigured ? "Unverified / Pending" : "Local offline"}
        </Badge>
      </div>

      <form onSubmit={(e) => void handlePasswordChange(e)} className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="eyebrow">Change Password</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">New password</Label>
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Confirm password</Label>
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
        </div>
        <Button type="submit" size="sm" disabled={updating}>
          {updating ? "Updating..." : "Update password"}
        </Button>
      </form>

      <div className="rounded-2xl border border-border bg-card p-6 flex items-center justify-between gap-4">
        <div>
          <div className="font-semibold text-sm">Revoke other browser sessions</div>
          <div className="text-xs text-muted-foreground">Signs out all other devices while keeping your current session active.</div>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!cloudConfigured || !user}
          onClick={() => {
            void logout("others").then(() => toast.success("Signed out of other active sessions."));
          }}
        >
          Sign out others
        </Button>
      </div>
    </div>
  );
}
