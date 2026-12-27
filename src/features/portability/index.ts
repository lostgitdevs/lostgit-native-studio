import { generateProjectFiles } from "@/features/codegen";
import { validateProjectExport } from "@/schemas/appSchema";
import type { AppSchema, Project } from "@/types";
import { createZip } from "@/utils/zip";

export function serializeProjectJson(project: Project): string {
  return JSON.stringify(
    {
      format: "lostgit-studio-project",
      exportedAt: new Date().toISOString(),
      project: {
        name: project.name,
        appName: project.appName,
        description: project.description,
        packageName: project.packageName,
        bundleId: project.bundleId,
        platforms: project.platforms,
        backend: project.backend,
        aiProvider: project.aiProvider,
      },
      app: project.app,
    },
    null,
    2,
  );
}

export function parseImportedProjectJson(
  jsonText: string,
): { ok: true; projectMeta: Partial<Project>; app: AppSchema } | { ok: false; error: string } {
  try {
    const raw = JSON.parse(jsonText) as unknown;
    return validateProjectExport(raw);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid JSON syntax",
    };
  }
}

export function createProjectZipBlob(project: Project): Blob {
  const nativeFiles = generateProjectFiles(project.app, project.packageName, project.bundleId);
  return createZip([
    { path: "lostgit.project.json", content: serializeProjectJson(project) },
    ...nativeFiles.map((f) => ({ path: f.path, content: f.content })),
  ]);
}
