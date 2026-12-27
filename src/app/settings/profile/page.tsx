"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { updateProfile } from "@/features/auth/service";
import { useSession } from "@/stores/session-store";

export default function SettingsProfilePage() {
  const { user, profile, cloudConfigured, refreshAccountContext } = useAuth();
  const { name, email, role, update } = useSession();

  const [fullName, setFullName] = useState(profile?.fullName || name);
  const [displayName, setDisplayName] = useState(profile?.displayName || name);
  const [username, setUsername] = useState(profile?.username || "developer");
  const [bio, setBio] = useState(profile?.bio || "");
  const [designation, setDesignation] = useState(profile?.designation || role);
  const [websiteUrl, setWebsiteUrl] = useState(profile?.websiteUrl || "");
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl || "");
  const [timezone, setTimezone] = useState(profile?.timezone || "UTC");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setDisplayName(profile.displayName);
      setUsername(profile.username);
      setBio(profile.bio);
      setDesignation(profile.designation || role);
      setWebsiteUrl(profile.websiteUrl);
      setGithubUrl(profile.githubUrl);
      setTimezone(profile.timezone);
    }
  }, [profile, role]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    update({ name: displayName || fullName, role: designation });

    if (!cloudConfigured || !user) {
      toast.success("Profile saved locally (offline mode)");
      return;
    }

    setSaving(true);
    try {
      await updateProfile(user.id, {
        fullName: fullName.trim(),
        displayName: displayName.trim(),
        username: username.trim(),
        bio: bio.trim(),
        designation: designation.trim(),
        websiteUrl: websiteUrl.trim(),
        githubUrl: githubUrl.trim(),
        timezone: timezone.trim(),
      });
      await refreshAccountContext();
      toast.success("Profile saved to Supabase PostgreSQL");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          {cloudConfigured && user
            ? "Synced with your Supabase profile record."
            : "Personal details stored in your local demonstration session."}
        </p>
      </div>
      <form onSubmit={(e) => void handleSave(e)} className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Full name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Display name</Label>
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Username</Label>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} className="font-mono text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Auth email (read-only)</Label>
            <Input value={user?.email ?? email} readOnly className="bg-subtle text-muted-foreground" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Designation</Label>
            <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Timezone</Label>
            <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Bio</Label>
          <Input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Building native Android & iOS experiences" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Website URL</Label>
            <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://builder.lostgit.com" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">GitHub URL</Label>
            <Input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/lostgit" />
          </div>
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </Button>
      </form>
    </div>
  );
}
