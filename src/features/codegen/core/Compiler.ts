import { generateAndroidProject } from "@/features/codegen/android/AndroidGenerator";
import type {
  ApplicationIR,
  CompilerDiagnostic,
  CompilerOptions,
  CompilerResult,
  DependencyIR,
  GeneratedFile,
  GeneratedSourceLocation,
} from "@/features/codegen/core/types";
import { generateIOSProject } from "@/features/codegen/ios/IOSGenerator";
import { buildApplicationIR } from "@/features/codegen/ir/IRBuilder";
import type { AppSchema } from "@/types";

export const COMPILER_VERSION = "7.0.0";

function buildDocumentationFiles(
  app: AppSchema,
  options: CompilerOptions,
  deps: DependencyIR[],
  diagnostics: CompilerDiagnostic[],
): GeneratedFile[] {
  const pkg = options.packageName;
  const bundle = options.bundleId;
  const appName = options.applicationName || app.name;

  const docs: GeneratedFile[] = [
    {
      path: "documentation/README.md",
      language: "markdown",
      platform: "docs",
      generatedBy: "LostGitCompiler/7.0",
      content: `# ${appName} — Generated Native Source Code

Generated deterministically by **LostGit Native Studio Compiler v${COMPILER_VERSION}** from \`shared/app.schema.json\` (Schema v${app.schemaVersion}).

- **Targets**: ${options.target}
- **Android Package**: \`${pkg}\`
- **iOS Bundle Identifier**: \`${bundle}\`
- **Screens**: ${app.screens.map((s) => s.name).join(", ")}
`,
    },
    {
      path: "documentation/ANDROID_SETUP.md",
      language: "markdown",
      platform: "docs",
      generatedBy: "LostGitCompiler/7.0",
      content: `# Android Setup Instructions

1. Open the \`android/\` directory in **Android Studio Ladybug (or newer)** with JDK 17+.
2. Android Studio will download Gradle **8.11.1** per \`gradle/wrapper/gradle-wrapper.properties\` and sync dependencies from \`gradle/libs.versions.toml\`.
3. Run unit tests: \`./gradlew :app:testDebugUnitTest\`
4. Build debug APK: \`./gradlew :app:assembleDebug\`
`,
    },
    {
      path: "documentation/IOS_SETUP.md",
      language: "markdown",
      platform: "docs",
      generatedBy: "LostGitCompiler/7.0",
      content: `# iOS Setup Instructions

1. On **macOS**, install [XcodeGen](https://github.com/yonaskolb/XcodeGen) or open \`ios/Package.swift\` directly in **Xcode 15+**.
2. To generate an \`.xcodeproj\` from \`ios/project.yml\`:
   \`\`\`bash
   cd ios && xcodegen generate
   \`\`\`
3. Open the generated workspace/project in Xcode and build for any iOS ${options.iosDeploymentTarget ?? "17.0"}+ Simulator.
`,
    },
    {
      path: "documentation/DEPENDENCIES.md",
      language: "markdown",
      platform: "docs",
      generatedBy: "LostGitCompiler/7.0",
      content: `# Pinned Native Dependencies

${deps.map((d) => `- **[${d.platform.toUpperCase()}] ${d.name}** (\`${d.coordinate}:${d.version}\`) — ${d.purpose}`).join("\n")}
`,
    },
    {
      path: "documentation/KNOWN_LIMITATIONS.md",
      language: "markdown",
      platform: "docs",
      generatedBy: "LostGitCompiler/7.0",
      content: `# Compiler Diagnostics & Known Limitations

${diagnostics.length === 0 ? "No warnings or unsupported components reported." : diagnostics.map((d) => `- **[${d.severity.toUpperCase()} · ${d.platform}] ${d.code}**: ${d.message}`).join("\n")}

Note: Supabase, Firebase, payment gateways, and production binary signing require Phase 08–09 integrations.
`,
    },
  ];

  return docs;
}

export function compileNativeProject(rawApp: AppSchema, options: CompilerOptions): CompilerResult {
  const start = Date.now();
  const files: GeneratedFile[] = [];
  const diagnostics: CompilerDiagnostic[] = [];
  const sourceMap: GeneratedSourceLocation[] = [];
  const dependencies: DependencyIR[] = [];

  let androidIR: ApplicationIR | null = null;
  let iosIR: ApplicationIR | null = null;

  if (options.target === "android" || options.target === "both") {
    androidIR = buildApplicationIR(rawApp, "android", options);
    const androidOut = generateAndroidProject(androidIR, {
      includeComments: options.includeComments,
      includeTests: options.includeTests,
    });
    files.push(...androidOut.files);
    sourceMap.push(...androidOut.sourceMap);
    diagnostics.push(...androidIR.diagnostics);
    dependencies.push(...androidIR.dependencies);
  }

  if (options.target === "ios" || options.target === "both") {
    iosIR = buildApplicationIR(rawApp, "ios", options);
    const iosOut = generateIOSProject(iosIR, {
      includeComments: options.includeComments,
      includeTests: options.includeTests,
    });
    files.push(...iosOut.files);
    sourceMap.push(...iosOut.sourceMap);
    diagnostics.push(...iosIR.diagnostics);
    dependencies.push(...iosIR.dependencies);
  }

  // Always bundle clean portable schema without editor transient state
  files.push({
    path: "shared/app.schema.json",
    language: "json",
    platform: "shared",
    generatedBy: "LostGitCompiler/7.0",
    content: JSON.stringify(rawApp, null, 2),
  });

  if (options.includeDocs !== false) {
    files.push(...buildDocumentationFiles(rawApp, options, dependencies, diagnostics));
  }

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const success = options.strictMode ? errorCount === 0 : true;

  const manifestObj = {
    compilerVersion: COMPILER_VERSION,
    applicationName: options.applicationName || rawApp.name,
    schemaVersion: rawApp.schemaVersion,
    target: options.target,
    packageName: options.packageName,
    bundleId: options.bundleId,
    versionName: options.versionName ?? "1.0.0",
    buildNumber: options.buildNumber ?? 1,
    fileCount: files.length + 1,
    errorCount,
    warningCount: diagnostics.filter((d) => d.severity === "warning").length,
    dependencies,
    files: files.map((f) => f.path),
  };
  const manifestJson = JSON.stringify(manifestObj, null, 2);

  files.push({
    path: "generation-manifest.json",
    language: "json",
    platform: "shared",
    generatedBy: "LostGitCompiler/7.0",
    content: manifestJson,
  });

  return {
    success,
    compilerVersion: COMPILER_VERSION,
    durationMs: Math.max(1, Date.now() - start),
    files,
    androidIR,
    iosIR,
    diagnostics,
    sourceMap,
    dependencies,
    manifestJson,
  };
}
