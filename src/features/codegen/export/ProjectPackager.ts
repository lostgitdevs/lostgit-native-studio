import { compileNativeProject } from "@/features/codegen/core/Compiler";
import type { CompilerOptions, CompilerResult, ExportTarget } from "@/features/codegen/core/types";
import { sanitizeArchivePath } from "@/features/codegen/shared/safety";
import type { AppSchema } from "@/types";
import { createZip } from "@/utils/zip";

export interface ExportArchiveResult {
  compilerResult: CompilerResult;
  blob: Blob;
  filename: string;
  filePaths: string[];
}

export function buildNativeExportArchive(
  app: AppSchema,
  options: CompilerOptions,
  userEdits: Record<string, string> = {},
): ExportArchiveResult {
  const result = compileNativeProject(app, options);

  const selectedFiles = result.files.filter((f) => {
    if (options.target === "both") return true;
    return f.platform === options.target || f.platform === "shared" || f.platform === "docs";
  });

  const slug = (options.applicationName || app.name || "lostgit-app")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "lostgit-app";

  const entries = selectedFiles.map((f) => ({
    path: sanitizeArchivePath(`${slug}/${f.path}`),
    content: userEdits[f.path] ?? f.content,
  }));

  const blob = createZip(entries);
  const suffix: Record<ExportTarget, string> = {
    android: "android-kotlin",
    ios: "ios-swiftui",
    both: "native-projects",
  };

  return {
    compilerResult: result,
    blob,
    filename: `${slug}-${suffix[options.target]}.zip`,
    filePaths: entries.map((e) => e.path),
  };
}
