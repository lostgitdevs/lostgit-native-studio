"use client";

import { useState } from "react";
import { CheckCircle2, Plug } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { integrationCategories, integrations } from "@/data/integrations";
import { useIntegrationsStore } from "@/stores/integrations-store";
import type { Integration } from "@/types";

export default function DashboardIntegrationsPage() {
  const { connected, connect, disconnect, markTested } = useIntegrationsStore();
  const [cat, setCat] = useState("All");
  const [editing, setEditing] = useState<Integration | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  const openConfig = (item: Integration) => {
    setEditing(item);
    setFormValues(connected[item.slug]?.config ?? {});
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    connect(editing.slug, formValues);
    toast.success(`${editing.name} connector configuration saved locally`);
    setEditing(null);
  };

  const list = integrations.filter((i) => (cat === "All" ? true : i.category === cat));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Workspace connector presets. Configure live project data adapters cleanly inside Studio &rarr; Integrations &amp; Database.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", ...integrationCategories].map((c) => (
          <Button key={c} size="sm" variant={cat === c ? "default" : "outline"} className="text-xs h-7" onClick={() => setCat(c)}>
            {c}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((item) => {
          const isConn = Boolean(connected[item.slug]?.enabled);
          return (
            <div key={item.slug} className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Plug className="h-4 w-4 text-primary" />
                    <span className="font-semibold text-sm">{item.name}</span>
                  </div>
                  <Badge variant={isConn ? "default" : "outline"} className="text-[10px] font-mono">
                    {isConn ? "Configured" : item.availability}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => openConfig(item)}>
                  Configure
                </Button>
                {isConn && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="text-xs"
                    onClick={() => {
                      markTested(item.slug);
                      toast.success(`${item.name} local validation checked`);
                    }}
                  >
                    Test
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.name} configuration</DialogTitle>
            <DialogDescription>
              Local preset configuration — customer production secrets are stored server-side via the Studio API broker.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="space-y-4">
              {editing.fields.map((f) => (
                <div key={f.key} className="space-y-1.5">
                  <Label className="text-xs">{f.label}</Label>
                  <Input
                    type={f.secret ? "password" : "text"}
                    placeholder={f.placeholder}
                    value={formValues[f.key] ?? ""}
                    onChange={(e) => setFormValues({ ...formValues, [f.key]: e.target.value })}
                  />
                </div>
              ))}
              <DialogFooter className="gap-2">
                {connected[editing.slug] && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive mr-auto"
                    onClick={() => {
                      disconnect(editing.slug);
                      setEditing(null);
                      toast.info("Disconnected");
                    }}
                  >
                    Disconnect
                  </Button>
                )}
                <Button type="submit" className="gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Save config
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
