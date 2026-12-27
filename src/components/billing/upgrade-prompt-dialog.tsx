"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface UpgradePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requestedFeature: string;
  currentPlanName: string;
  currentUsageSummary: string;
  requiredAllowance: string;
}

/**
 * Dismissible contextual upgrade modal. Always preserves unsaved editor state
 * and lets users dismiss cleanly or purchase additional credits / upgrade plan.
 */
export function UpgradePromptDialog({
  open,
  onOpenChange,
  requestedFeature,
  currentPlanName,
  currentUsageSummary,
  requiredAllowance,
}: UpgradePromptProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" /> Upgrade or Top-Up Required
          </DialogTitle>
          <DialogDescription className="text-xs">
            Your unsaved project work remains preserved safely in your workspace.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border bg-surface p-3.5 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Requested feature</span>
            <span className="font-semibold">{requestedFeature}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Current plan</span>
            <span className="font-mono uppercase">{currentPlanName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Current usage</span>
            <span className="font-mono">{currentUsageSummary}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Required allowance</span>
            <span className="font-mono text-primary">{requiredAllowance}</span>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Continue Editing
          </Button>
          <Button asChild size="sm">
            <Link href="/pricing">View Upgrade & Credit Packs</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
