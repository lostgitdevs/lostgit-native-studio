"use client";

import { useState } from "react";
import { Key, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SettingsApiKeysPage() {
  const [keys, setKeys] = useState([
    { id: "key_1", label: "Local Workspace Token", prefix: "lg_local_9a4f••••", created: "2026-12-10" },
  ]);
  const [label, setLabel] = useState("");

  const createDemoKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setKeys([
      ...keys,
      { id: `key_${keys.length + 1}`, label: label.trim(), prefix: "lg_sandbox_••••", created: "2026-12-27" },
    ]);
    setLabel("");
    toast.success("Created local sandbox token reference");
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">API Keys</h1>
        <p className="text-sm text-muted-foreground">Workspace scoped API key references (production key minting requires connected Supabase auth &amp; vault).</p>
      </div>

      <form onSubmit={createDemoKey} className="flex gap-2">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Token label (e.g. CI Runner)" />
        <Button type="submit" className="gap-1.5 shrink-0">
          <Plus className="h-4 w-4" /> Create token reference
        </Button>
      </form>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {keys.map((k) => (
          <div key={k.id} className="p-4 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <Key className="h-4 w-4 text-primary" />
              <div>
                <div className="font-medium text-sm">{k.label}</div>
                <div className="font-mono text-muted-foreground">{k.prefix} · {k.created}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setKeys(keys.filter((x) => x.id !== k.id))}
              className="text-muted-foreground hover:text-destructive"
              aria-label={`Revoke ${k.label}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
