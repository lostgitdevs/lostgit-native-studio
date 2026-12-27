"use client";

import { useEffect, useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAssetsStore } from "@/stores/assets-store";

export default function DashboardAssetsPage() {
  const { assets, loaded, loadAssets, uploadAsset, removeAsset } = useAssetsStore();
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!loaded) void loadAssets();
  }, [loaded, loadAssets]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const saved = await uploadAsset(file);
    toast.success(`Saved "${saved.name}" to local IndexedDB`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Asset Manager</h1>
          <p className="text-sm text-muted-foreground">Local images, icons, and vectors persisted in IndexedDB (Dexie).</p>
        </div>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
        <Button onClick={() => inputRef.current?.click()} className="gap-2">
          <Plus className="h-4 w-4" /> Upload asset
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {assets.map((a) => (
          <div key={a.id} className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="h-32 bg-subtle dot-grid flex items-center justify-center border-b border-border overflow-hidden">
              <img src={a.dataUrl} alt={a.name} className="w-full h-full object-cover" />
            </div>
            <div className="p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium truncate">{a.name}</span>
                <Badge variant="outline" className="text-[10px] font-mono">{a.kind}</Badge>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                <span>{a.width}×{a.height} · {Math.max(1, Math.round(a.sizeBytes / 1024))} KB</span>
                <button
                  type="button"
                  onClick={() => void removeAsset(a.id)}
                  className="hover:text-destructive"
                  aria-label={`Remove ${a.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
