"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function SettingsConnectedAccountsPage() {
  const [accounts, setAccounts] = useState([
    { id: "github", name: "GitHub", handle: "@lostgit-demo", connected: true },
    { id: "google", name: "Google", handle: "riya@example.com", connected: true },
    { id: "apple", name: "Apple", handle: "Not linked", connected: false },
  ]);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Connected Accounts</h1>
        <p className="text-sm text-muted-foreground">OAuth identities linked via Supabase Auth for sign-in and repository export.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {accounts.map((acc) => (
          <div key={acc.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-sm flex items-center gap-2">
                <span>{acc.name}</span>
                <Badge variant={acc.connected ? "default" : "outline"} className="text-[10px] font-mono">
                  {acc.connected ? "Linked" : "Unlinked"}
                </Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{acc.handle}</div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setAccounts(accounts.map((a) => (a.id === acc.id ? { ...a, connected: !a.connected } : a)));
                toast.info(`Updated ${acc.name} OAuth state`);
              }}
            >
              {acc.connected ? "Disconnect" : "Connect"}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
