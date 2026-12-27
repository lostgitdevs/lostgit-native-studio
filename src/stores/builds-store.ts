import { create } from "zustand";
import { builds as seedBuilds } from "@/data/team";
import type { BuildJob, Platform } from "@/types";
import { uid } from "@/utils/misc";

interface BuildsState {
  jobs: BuildJob[];
  addBuild: (platform: Platform, version: string, kind: string) => BuildJob;
  updateBuild: (id: string, patch: Partial<BuildJob>) => void;
}

export const useBuildsStore = create<BuildsState>((set) => ({
  jobs: seedBuilds,
  addBuild: (platform, version, kind) => {
    const job: BuildJob = {
      id: uid("bld"),
      platform,
      version,
      kind,
      status: "running",
      createdBy: "u1",
      duration: "0m 00s",
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ jobs: [job, ...s.jobs] }));
    return job;
  },
  updateBuild: (id, patch) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)),
    })),
}));
