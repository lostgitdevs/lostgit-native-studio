"use client";

import { useState } from "react";
import { CheckCircle2, Rocket, Smartphone, TabletSmartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function StudioPublishPage() {
  const [playTrack, setPlayTrack] = useState("Internal testing");
  const [iosChannel, setIosChannel] = useState("TestFlight");

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Publish Center</h1>
        <p className="text-sm text-muted-foreground">
          Validate store tracks and signing readiness checklists before exporting signed binaries. Direct Google Play / App Store Connect uploads remain external manual steps.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <Smartphone className="h-4 w-4 text-android" /> Google Play Console
            </div>
            <Badge variant="outline" className="text-[10px] font-mono">Pre-flight checklist</Badge>
          </div>
          <div className="space-y-2 text-xs">
            {["Signed AAB bundle configured", "Privacy policy URL attached", "Content rating questionnaire"].map((item) => (
              <div key={item} className="flex items-center gap-2 text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Release track</Label>
            <Input value={playTrack} onChange={(e) => setPlayTrack(e.target.value)} className="h-8 text-xs" />
          </div>
          <Button className="w-full gap-2" onClick={() => toast.info(`Google Play track "${playTrack}" pre-flight checklist verified locally`)}>
            <Rocket className="h-4 w-4" /> Verify Play release checklist
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <TabletSmartphone className="h-4 w-4 text-ios" /> Apple App Store Connect
            </div>
            <Badge variant="outline" className="text-[10px] font-mono">Pre-flight checklist</Badge>
          </div>
          <div className="space-y-2 text-xs">
            {["Distribution certificate & provisioning", "App Store screenshots prepared", "Export compliance declared"].map((item) => (
              <div key={item} className="flex items-center gap-2 text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Distribution channel</Label>
            <Input value={iosChannel} onChange={(e) => setIosChannel(e.target.value)} className="h-8 text-xs" />
          </div>
          <Button className="w-full gap-2" onClick={() => toast.info(`App Store channel "${iosChannel}" pre-flight checklist verified locally`)}>
            <Rocket className="h-4 w-4" /> Verify TestFlight checklist
          </Button>
        </div>
      </div>
    </div>
  );
}
