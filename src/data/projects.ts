import type { Project } from "@/types";
import { templates } from "./templates";
import { makeApp } from "./apps";

const seed = (i: number, slug: string, name: string, extra: Partial<Project>): Project => {
  const tpl = templates.find((t) => t.slug === slug) ?? templates[0]!;
  const id = `prj_${slug}`;
  return {
    id, name, appName: name, description: tpl.description,
    packageName: `com.northwind.${slug}`, bundleId: `com.northwind.${slug}`,
    platforms: ["android", "ios"], favorite: false, trashed: false, archived: false, shared: false,
    collaborators: ["u1"], buildStatus: "none", backend: "Supabase", aiProvider: "Claude",
    createdAt: `2026-11-${10 + i}T10:00:00Z`, updatedAt: `2026-12-${25 - i * 2}T1${i}:20:00Z`,
    app: makeApp({ ...tpl.spec, id, name }),
    ...extra,
  };
};

export const seedProjects: Project[] = [
  seed(0, "atelier", "Atelier Store", { favorite: true, collaborators: ["u1", "u2", "u3"], buildStatus: "success" }),
  seed(1, "ledger", "Ledger", { favorite: true, collaborators: ["u1", "u3"], buildStatus: "running", shared: true }),
  seed(2, "stride", "Stride", { collaborators: ["u1", "u4"], buildStatus: "failed" }),
  seed(3, "parley", "Parley", { collaborators: ["u1", "u5", "u2"], shared: true, buildStatus: "success" }),
  seed(4, "tiffin", "Tiffin Kitchen", { collaborators: ["u1"] }),
];
