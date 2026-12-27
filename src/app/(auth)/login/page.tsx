"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { signInWithEmail, signInWithOAuth } from "@/features/auth/service";
import { loginFormSchema, sanitizeRedirectPath } from "@/features/auth/validation";
import { useSession } from "@/stores/session-store";

function LoginFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { cloudConfigured } = useAuth();
  const { signIn } = useSession();

  const [email, setEmail] = useState(cloudConfigured ? "" : "riya@example.com");
  const [password, setPassword] = useState(cloudConfigured ? "" : "demo-password");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const errParam = params?.get("error");
    if (errParam) setError(errParam);
  }, [params]);

  const nextPath = sanitizeRedirectPath(params?.get("next"), "/dashboard");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cloudConfigured) {
      if (!email.includes("@") || password.length < 4) {
        setError("Enter a valid email and at least 4 characters (local offline mode).");
        return;
      }
      signIn({ email });
      toast.success("Signed in locally (configure Supabase in .env.local for cloud sync)");
      router.push(nextPath);
      return;
    }

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid credentials.");
      return;
    }

    setLoading(true);
    try {
      await signInWithEmail(parsed.data);
      toast.success("Signed in to LostGit Studio Cloud");
      router.push(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    if (!cloudConfigured) {
      toast.info(`${provider} OAuth requires Supabase credentials & provider config in .env.local. Entering local offline mode.`);
      signIn({ email: "riya@example.com", name: "Riya Kapoor" });
      router.push(nextPath);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await signInWithOAuth(provider, nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to sign in with ${provider}.`);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in to LostGit Studio</h1>
        <p className="text-sm text-muted-foreground">
          {cloudConfigured
            ? "Authenticate with your cloud workspace and synchronize projects."
            : "Cloud credentials unconfigured — using offline-first local mode."}
        </p>
      </div>

      {!cloudConfigured && (
        <div className="rounded-lg border border-border bg-subtle px-3 py-2 text-[11px] text-muted-foreground flex items-start gap-2">
          <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
          <span>
            Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to enable cloud auth.
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => void handleOAuth("google")} disabled={loading}>
          Continue with Google
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => void handleOAuth("github")} disabled={loading}>
          Continue with GitHub
        </Button>
      </div>

      <div className="relative flex items-center justify-center">
        <span className="w-full border-t border-border" />
        <span className="px-2 bg-background text-[11px] font-mono text-muted-foreground uppercase">or email</span>
        <span className="w-full border-t border-border" />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-pw">Password</Label>
            <Link href="/forgot-password" className="text-xs text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-pw"
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-9"
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              aria-label="Toggle password visibility"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Checkbox checked={remember} onCheckedChange={(c) => setRemember(Boolean(c))} /> Keep session active
        </label>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
        </Button>
      </form>

      <div className="text-xs text-center text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="text-primary font-medium hover:underline">
          Create one
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormInner />
    </Suspense>
  );
}
