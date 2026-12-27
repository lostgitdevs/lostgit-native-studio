import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { seedProjects } from "@/data/projects";
import { blankApp, makeApp } from "@/data/apps";
import { findTemplate } from "@/data/templates";
import { safeZustandStorage } from "@/lib/storage/safeStorage";
import type { AppSchema, BuildStatus, Platform, Project } from "@/types";
import { slugify, uid } from "@/utils/misc";

export interface ProjectVersion {
  id: string;
  label: string;
  createdAt: string;
  author: string;
  schema: AppSchema;
}

interface ProjectsState {
  projects: Project[];
  versions: Record<string, ProjectVersion[]>;
  createProject: (input: {
    name: string;
    appName?: string;
    description?: string;
    packageName?: string;
    bundleId?: string;
    platforms?: Platform[];
    primary?: string;
    mode?: "light" | "dark";
    backend?: string;
    aiProvider?: string;
    templateSlug?: string;
    customApp?: AppSchema;
  }) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  updateProjectApp: (id: string, app: AppSchema) => void;
  toggleFavorite: (id: string) => void;
  duplicateProject: (id: string) => Project | null;
  trashProject: (id: string) => void;
  restoreProject: (id: string) => void;
  deleteProjectPermanently: (id: string) => void;
  archiveProject: (id: string) => void;
  setBuildStatus: (id: string, status: BuildStatus) => void;
  saveSnapshot: (id: string, label: string, author?: string) => void;
  restoreSnapshot: (id: string, versionId: string) => boolean;
}

function areAppsEquivalent(a: AppSchema, b: AppSchema): boolean {
  if (a === b) return true;
  if (
    a.name !== b.name ||
    a.initialScreenId !== b.initialScreenId ||
    a.theme.mode !== b.theme.mode ||
    a.theme.primary !== b.theme.primary ||
    a.theme.font !== b.theme.font ||
    a.screens.length !== b.screens.length ||
    a.variables.length !== b.variables.length ||
    a.workflows.length !== b.workflows.length
  ) {
    return false;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

export const useProjectsStore = create<ProjectsState>()(
  persist(
    (set, get) => ({
      projects: seedProjects,
      versions: {},
      createProject: (input) => {
        const id = uid("prj");
        const slug = slugify(input.name) || "app";
        const tpl = input.templateSlug ? findTemplate(input.templateSlug) : undefined;
        const app: AppSchema = input.customApp
          ? { ...input.customApp, name: input.appName ?? input.name }
          : tpl
            ? makeApp({ ...tpl.spec, id, name: input.appName ?? input.name, primary: input.primary ?? tpl.spec.primary, mode: input.mode ?? tpl.spec.mode })
            : blankApp(input.appName ?? input.name, input.primary ?? "#8B5CF6", input.mode ?? "dark");

        const now = new Date().toISOString();
        const project: Project = {
          id,
          name: input.name,
          appName: input.appName ?? input.name,
          description: input.description ?? (tpl?.description ?? "Dual-platform native mobile application."),
          packageName: input.packageName ?? `com.lostgit.${slug}`,
          bundleId: input.bundleId ?? `com.lostgit.${slug}`,
          platforms: input.platforms && input.platforms.length > 0 ? input.platforms : ["android", "ios"],
          favorite: false,
          trashed: false,
          archived: false,
          shared: false,
          collaborators: ["u1"],
          buildStatus: "none",
          backend: input.backend ?? "Supabase",
          aiProvider: input.aiProvider ?? "Claude",
          createdAt: now,
          updatedAt: now,
          app,
        };
        set((s) => ({
          projects: [project, ...s.projects],
          versions: {
            ...s.versions,
            [id]: [{ id: uid("ver"), label: "Initial schema", createdAt: now, author: "Riya Kapoor", schema: app }],
          },
        }));
        return project;
      },
      updateProject: (id, patch) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1) return s;
          const current = s.projects[idx]!;
          let changed = false;
          for (const key of Object.keys(patch) as (keyof Project)[]) {
            const nextVal = patch[key];
            if (key === "app" && nextVal) {
              if (!areAppsEquivalent(current.app, nextVal as AppSchema)) {
                changed = true;
                break;
              }
            } else if (!Object.is(current[key], nextVal)) {
              changed = true;
              break;
            }
          }
          if (!changed) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...current, ...patch, updatedAt: new Date().toISOString() };
          return { projects: nextProjects };
        }),
      updateProjectApp: (id, app) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1) return s;
          const current = s.projects[idx]!;
          if (areAppsEquivalent(current.app, app)) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...current, app, updatedAt: new Date().toISOString() };
          return { projects: nextProjects };
        }),
      toggleFavorite: (id) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...s.projects[idx]!, favorite: !s.projects[idx]!.favorite };
          return { projects: nextProjects };
        }),
      duplicateProject: (id) => {
        const src = get().projects.find((p) => p.id === id);
        if (!src) return null;
        const now = new Date().toISOString();
        const copy: Project = {
          ...structuredClone(src),
          id: uid("prj"),
          name: `${src.name} Copy`,
          appName: `${src.appName} Copy`,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ projects: [copy, ...s.projects] }));
        return copy;
      },
      trashProject: (id) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1 || s.projects[idx]!.trashed) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...s.projects[idx]!, trashed: true };
          return { projects: nextProjects };
        }),
      restoreProject: (id) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1) return s;
          const cur = s.projects[idx]!;
          if (!cur.trashed && !cur.archived) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...cur, trashed: false, archived: false };
          return { projects: nextProjects };
        }),
      deleteProjectPermanently: (id) =>
        set((s) => {
          if (!s.projects.some((p) => p.id === id)) return s;
          return { projects: s.projects.filter((p) => p.id !== id) };
        }),
      archiveProject: (id) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...s.projects[idx]!, archived: !s.projects[idx]!.archived };
          return { projects: nextProjects };
        }),
      setBuildStatus: (id, buildStatus) =>
        set((s) => {
          const idx = s.projects.findIndex((p) => p.id === id);
          if (idx === -1 || s.projects[idx]!.buildStatus === buildStatus) return s;
          const nextProjects = [...s.projects];
          nextProjects[idx] = { ...s.projects[idx]!, buildStatus };
          return { projects: nextProjects };
        }),
      saveSnapshot: (id, label, author = "Riya Kapoor") => {
        const project = get().projects.find((p) => p.id === id);
        if (!project) return;
        const snap: ProjectVersion = {
          id: uid("ver"),
          label,
          createdAt: new Date().toISOString(),
          author,
          schema: structuredClone(project.app),
        };
        set((s) => ({
          versions: {
            ...s.versions,
            [id]: [snap, ...(s.versions[id] ?? [])].slice(0, 25),
          },
        }));
      },
      restoreSnapshot: (id, versionId) => {
        const list = get().versions[id] ?? [];
        const target = list.find((v) => v.id === versionId);
        if (!target) return false;
        get().updateProjectApp(id, structuredClone(target.schema));
        return true;
      },
    }),
    { name: "lostgit-projects", storage: createJSONStorage(() => safeZustandStorage), skipHydration: true },
  ),
);
