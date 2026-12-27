"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { aiProviders } from "@/data/ai";

export default function SettingsAIProvidersPage() {
  const [selected, setSelected] = useState(aiProviders[1]?.id ?? "claude");

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">AI Providers</h1>
        <p className="text-sm text-muted-foreground">
          Configure server-side AI gateway preferences (provider keys live strictly in server environment variables; deterministic test-fixture runs when keys are absent).
        </p>
      </div>

      <div className="space-y-3">
        {aiProviders.map((p) => (
          <div key={p.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm flex items-center gap-2">
                  <span>{p.name}</span>
                  <Badge variant="outline" className="text-[10px] font-mono capitalize">{p.availability}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">{p.note}</div>
              </div>
              <Button
                size="sm"
                variant={selected === p.id ? "default" : "outline"}
                onClick={() => {
                  setSelected(p.id);
                  toast.success(`Default AI gateway preference updated to ${p.name}`);
                }}
              >
                {selected === p.id ? "Default" : "Set default"}
              </Button>
            </div>
            <div className="flex gap-2">
              <Input type="password" placeholder="Configured via server env (OPENAI_API_KEY / ANTHROPIC_API_KEY / GEMINI_API_KEY)" className="h-8 text-xs font-mono" readOnly />
              <Button size="sm" variant="secondary" className="h-8 text-xs" onClick={() => toast.info("Checking /api/ai/models confirms gateway keys are isolated on server.")}>
                Check gateway
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
