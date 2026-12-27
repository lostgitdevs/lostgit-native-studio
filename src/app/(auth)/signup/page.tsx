"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { signInWithOAuth, signUpWithEmail } from "@/features/auth/service";
import { signupFormSchema } from "@/features/auth/validation";
import { cn } from "@/lib/utils";
import { useSession } from "@/stores/session-store";

export default function SignupPage() {
  const router = useRouter();
  const { cloudConfigured } = useAuth();
  const { signIn } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  }, [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cloudConfigured) {
      if (!name.trim() || !email.includes("@")) {
        toast.error("Please enter your name and valid email.");
        return;
      }
      signIn({ name: name.trim(), email: email.trim() });
      toast.success("Local account initialized. Continuing to onboarding.");
      router.push("/onboarding");
      return;
    }

    const parsed = signupFormSchema.safeParse({ fullName: name, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check registration fields.");
      return;
    }

    setLoading(true);
    try {
      const res = await signUpWithEmail(parsed.data);
      signIn({ name: parsed.data.fullName, email: parsed.data.email });
      if (res.requiresEmailVerification) {
        toast.success("Check your inbox to verify your email address.");
        router.push(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
      } else {
        toast.success("Cloud account created! Continuing to onboarding.");
        router.push("/onboarding");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Create your studio account</h1>
        <p className="text-sm text-muted-foreground">
          {cloudConfigured
            ? "Create a cloud account to sync native Android & iOS apps across devices."
            : "Offline-first workspace mode (configure Supabase in .env.local for cloud auth)."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(["google", "github"] as const).map((p) => (
          <Button
            key={p}
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => {
              if (!cloudConfigured) {
                signIn({ name: "Riya Kapoor", email: "riya@example.com" });
                router.push("/onboarding");
              } else {
                void signInWithOAuth(p, "/onboarding").catch((err) =>
                  setError(err instanceof Error ? err.message : "OAuth unavailable"),
                );
              }
            }}
          >
            Sign up with {p === "google" ? "Google" : "GitHub"}
          </Button>
        ))}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="su-name">Full name</Label>
          <Input id="su-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Riya Kapoor" required />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="su-email">Work email</Label>
          <Input id="su-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="riya@example.com" required />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="su-pw">Password</Label>
          <div className="relative">
            <Input
              id="su-pw"
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters (1 uppercase, 1 number)"
              className="pr-9"
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-label="Toggle password visibility"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1 pt-1">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1 rounded-full transition-colors",
                  idx < strength ? (strength >= 3 ? "bg-success" : "bg-primary") : "bg-border",
                )}
              />
            ))}
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create account"}
        </Button>
      </form>

      <div className="text-xs text-center text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}
