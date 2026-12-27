import { compileNativeProject } from "@/features/codegen/core/Compiler";
import type { GeneratedFile as CompilerGeneratedFile } from "@/features/codegen/core/types";
import type { AppSchema, Screen } from "@/types";

export * from "@/features/codegen/core/types";
export { compileNativeProject, COMPILER_VERSION } from "@/features/codegen/core/Compiler";
export { buildNativeExportArchive } from "@/features/codegen/export/ProjectPackager";
export { COMPONENT_COMPATIBILITY_MATRIX, getCompatibilityEntry } from "@/features/codegen/validation/CompatibilityMatrix";

export interface GeneratedFile {
  path: string;
  language: "kotlin" | "swift" | "json" | "plaintext";
  platform: "android" | "ios" | "shared";
  content: string;
}

function toLegacyLang(lang: CompilerGeneratedFile["language"]): GeneratedFile["language"] {
  if (lang === "kotlin" || lang === "swift" || lang === "json") return lang;
  return "plaintext";
}

function toLegacyPlatform(plat: CompilerGeneratedFile["platform"]): GeneratedFile["platform"] {
  if (plat === "android" || plat === "ios") return plat;
  return "shared";
}

/**
 * Generates native Kotlin (Compose) and Swift (SwiftUI) project files deterministically.
 * Preserved API wrapper backed by the full Phase 07 LostGitCompiler engine.
 */
export function generateProjectFiles(app: AppSchema, packageName: string, bundleId: string): GeneratedFile[] {
  const res = compileNativeProject(app, {
    target: "both",
    applicationName: app.name,
    packageName,
    bundleId,
    includeTests: true,
    includeDocs: true,
    includeComments: true,
  });

  return res.files.map((f) => ({
    path: f.path,
    language: toLegacyLang(f.language),
    platform: toLegacyPlatform(f.platform),
    content: f.content,
  }));
}

export function generateKotlinScreen(screen: Screen, app: AppSchema): string {
  const single: AppSchema = { ...app, initialScreenId: screen.id, screens: [screen] };
  const res = compileNativeProject(single, {
    target: "android",
    applicationName: app.name,
    packageName: "com.lostgit.generated",
    bundleId: "com.lostgit.generated",
    includeTests: false,
    includeDocs: false,
  });
  return res.files.find((f) => f.path.includes("/ui/screens/"))?.content ?? "";
}

export function generateSwiftScreen(screen: Screen, app: AppSchema): string {
  const single: AppSchema = { ...app, initialScreenId: screen.id, screens: [screen] };
  const res = compileNativeProject(single, {
    target: "ios",
    applicationName: app.name,
    packageName: "com.lostgit.generated",
    bundleId: "com.lostgit.generated",
    includeTests: false,
    includeDocs: false,
  });
  return res.files.find((f) => f.path.includes("/Views/Screens/"))?.content ?? "";
}
