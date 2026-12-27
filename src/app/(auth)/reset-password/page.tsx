"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { updatePassword } from "@/features/auth/service";
import { passwordUpdateSchema } from "@/features/auth/validation";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { cloudConfigured } = useAuth();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = passwordUpdateSchema.safeParse({ password: pw, confirmPassword: confirm });
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? "Invalid password.");
      return;
    }

    if (!cloudConfigured) {
      toast.success("Password updated (local mode preview)");
      router.push("/login");
      return;
    }

    setLoading(true);
    try {
      await updatePassword(check.data.password);
      toast.success("Password updated securely.");
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="text-sm text-muted-foreground">Must be at least 8 characters with uppercase and numbers.</p>
      </div>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="npw">New password</Label>
          <Input id="npw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cpw">Confirm password</Label>
          <Input id="cpw" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
        </Button>
      </form>
      <div className="text-xs text-center">
        <Link href="/login" className="text-primary hover:underline">Back to sign in</Link>
      </div>
    </div>
  );
}
