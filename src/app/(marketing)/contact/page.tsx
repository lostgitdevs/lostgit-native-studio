"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("general");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticketInfo, setTicketInfo] = useState<{ ticketId: string; status: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || message.trim().length < 10) {
      toast.error("Please provide your name, email, and a message of at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), topic, message: message.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; ticketId?: string; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Unable to submit inquiry.");
        return;
      }
      setTicketInfo({ ticketId: data.ticketId ?? "recorded", status: data.message ?? "Recorded cleanly." });
      toast.success(data.message ?? "Inquiry recorded cleanly.");
    } catch {
      toast.error("Network error while sending inquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl px-4 sm:px-6 py-16 space-y-8">
      <div className="space-y-3">
        <div className="eyebrow">Contact · LostGit Solutions</div>
        <h1 className="headline text-4xl">Get in touch</h1>
        <p className="text-muted-foreground text-sm">
          Ask about enterprise deployments, dedicated Android/macOS build runners, billing, or commercial onboarding.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="c-name">Full name</Label>
            <Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Riya Kapoor" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-email">Work email</Label>
            <Input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-topic">Topic</Label>
          <select
            id="c-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="general">General inquiry</option>
            <option value="enterprise">Enterprise &amp; self-hosted runners</option>
            <option value="billing">Billing &amp; subscriptions</option>
            <option value="security">Security &amp; compliance</option>
            <option value="support">Technical support</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-msg">Message</Label>
          <Textarea id="c-msg" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us about the mobile apps you are building..." />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <span className="text-xs font-mono text-muted-foreground">
            {ticketInfo ? `${ticketInfo.ticketId} · ${ticketInfo.status}` : "Validated server submission (/api/contact)"}
          </span>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Sending..." : ticketInfo ? "Submitted" : "Send message"}
          </Button>
        </div>
      </form>
    </section>
  );
}
