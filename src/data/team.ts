import type { BuildJob, Subscription, User } from "@/types";

// Demonstration people and usage. None of this describes real customers.
export const team: User[] = [
  { id: "u1", name: "Riya Kapoor", email: "riya@example.com", role: "Owner", hue: 265 },
  { id: "u2", name: "Arjun Nair", email: "arjun@example.com", role: "Admin", hue: 210 },
  { id: "u3", name: "Meera Iyer", email: "meera@example.com", role: "Editor", hue: 150 },
  { id: "u4", name: "Kabir Shah", email: "kabir@example.com", role: "Editor", hue: 30 },
  { id: "u5", name: "Lena Fischer", email: "lena@example.com", role: "Viewer", hue: 340 },
];
export const userById = (id: string): User => team.find((u) => u.id === id) ?? (team[0] as User);

export const subscription: Subscription = {
  plan: "pro",
  renewsOn: "2027-01-18",
  aiCredits: { used: 1284, limit: 2000 },
  builds: { used: 11, limit: 30 },
  storageGb: { used: 3.4, limit: 20 },
  projects: { used: 5, limit: 999 },
  seats: { used: 5, limit: 5 },
};

export const builds: BuildJob[] = [
  { id: "bld_1042", platform: "android", version: "1.4.0 (14)", kind: "Release · AAB", status: "success", createdBy: "u1", duration: "4m 12s", createdAt: "2026-12-24T09:12:00Z" },
  { id: "bld_1041", platform: "ios", version: "1.4.0 (22)", kind: "Release · IPA", status: "success", createdBy: "u1", duration: "6m 48s", createdAt: "2026-12-24T09:10:00Z" },
  { id: "bld_1040", platform: "android", version: "1.3.2 (13)", kind: "Debug · APK", status: "failed", createdBy: "u2", duration: "1m 05s", createdAt: "2026-12-22T15:40:00Z" },
  { id: "bld_1039", platform: "ios", version: "1.3.2 (21)", kind: "TestFlight", status: "success", createdBy: "u3", duration: "7m 20s", createdAt: "2026-12-20T11:02:00Z" },
  { id: "bld_1038", platform: "android", version: "1.3.1 (12)", kind: "Debug · APK", status: "success", createdBy: "u4", duration: "2m 44s", createdAt: "2026-12-18T18:25:00Z" },
];

export const usageSeries = [
  { month: "Jul", credits: 620, builds: 4, storage: 1.1, projects: 2, members: 2 },
  { month: "Aug", credits: 840, builds: 7, storage: 1.6, projects: 3, members: 3 },
  { month: "Sep", credits: 1110, builds: 9, storage: 2.0, projects: 3, members: 3 },
  { month: "Oct", credits: 980, builds: 6, storage: 2.5, projects: 4, members: 4 },
  { month: "Nov", credits: 1460, builds: 14, storage: 3.0, projects: 5, members: 5 },
  { month: "Dec", credits: 1284, builds: 11, storage: 3.4, projects: 5, members: 5 },
];

export const activity = [
  { id: "a1", who: "u2", what: "edited the Checkout screen in", target: "Atelier Store", at: "2026-12-25T17:40:00Z" },
  { id: "a2", who: "u1", what: "started a demo Android build for", target: "Atelier Store", at: "2026-12-25T15:05:00Z" },
  { id: "a3", who: "u3", what: "added 4 components to", target: "Ledger", at: "2026-12-24T12:30:00Z" },
  { id: "a4", who: "u4", what: "connected the Sign in workflow in", target: "Stride", at: "2026-12-23T10:10:00Z" },
  { id: "a5", who: "u5", what: "commented on", target: "Parley", at: "2026-12-22T08:45:00Z" },
];

export const notifications = [
  { id: "n1", title: "Demo build finished", body: "Atelier Store · Android release finished in the simulator.", at: "2026-12-25T15:10:00Z", unread: true, kind: "build" },
  { id: "n2", title: "Arjun invited you to Ledger", body: "You can now edit this project.", at: "2026-12-24T09:00:00Z", unread: true, kind: "team" },
  { id: "n3", title: "AI credits at 64%", body: "1,284 of 2,000 credits used this month.", at: "2026-12-23T07:30:00Z", unread: false, kind: "usage" },
  { id: "n4", title: "New template: Oracle", body: "A conversational assistant starter was added.", at: "2026-12-18T12:00:00Z", unread: false, kind: "product" },
];
