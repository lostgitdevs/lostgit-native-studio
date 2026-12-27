"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/AuthProvider";
import { resendVerificationEmail } from "@/features/auth/service";
import { useSession } from "@/stores/session-store";

function VerifyEmailInner() {
  const params = useSearchParams();
  const { cloudConfigured } = useAuth();
  const { email: sessionEmail } = useSession();
  const email = params?.get("email") || sessionEmail;
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0) return;
    if (!cloudConfigured) {
      setCooldown(30);
      toast.success("Verification resend previewed (local mode).");
      return;
    }
    try {
      await resendVerificationEmail(email);
      setCooldown(60);
      toast.success(`Verification email resent to ${email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resend email.");
    }
  };

  return (
    <div className="space-y-6 text-center">
      <div className="mx-auto h-12 w-12 rounded-2xl border border-border bg-elevated flex items-center justify-center">
        <MailCheck className="h-6 w-6 text-primary" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p className="text-sm text-muted-foreground">
          {cloudConfigured ? "A verification link was sent to " : "Offline mode preview for "}
          <span className="font-mono text-foreground">{email}</span>.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Button asChild><Link href="/login">Back to sign in</Link></Button>
        <Button variant="outline" disabled={cooldown > 0} onClick={() => void handleResend()}>
          {cooldown > 0 ? `Resend available in ${cooldown}s` : "Resend verification email"}
        </Button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailInner />
    </Suspense>
  );
}
