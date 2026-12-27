import type { BuildDiagnosticRecord, BuildPlatform } from "@/features/builds/types";
import type { GeneratedSourceLocation } from "@/features/codegen/core/types";
import { redactStringSecrets } from "@/features/integrations/security/redaction";
import { uid } from "@/utils/misc";

function matchSourceLocation(
  filePath: string | undefined,
  lineNumber: number | undefined,
  sourceMap: GeneratedSourceLocation[],
): { componentId?: string; screenId?: string } {
  if (!filePath || sourceMap.length === 0) return {};
  const normalized = filePath.replace(/\\/g, "/");
  const candidate = sourceMap.find((loc) => {
    const fileMatch = normalized.endsWith(loc.filePath) || loc.filePath.endsWith(normalized.split("/").slice(-2).join("/"));
    if (!fileMatch) return false;
    if (lineNumber === undefined) return true;
    return lineNumber >= loc.startLine && lineNumber <= loc.endLine;
  });
  return candidate ? { componentId: candidate.componentId, screenId: candidate.screenId } : {};
}

export function parseCompilerDiagnostics(params: {
  buildJobId: string;
  attemptId: string;
  platform: BuildPlatform;
  rawOutput: string;
  sourceMap?: GeneratedSourceLocation[];
}): BuildDiagnosticRecord[] {
  const diagnostics: BuildDiagnosticRecord[] = [];
  const sourceMap = params.sourceMap ?? [];
  const lines = params.rawOutput.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = redactStringSecrets(rawLine.trim());
    if (!line) continue;

    // 1. Kotlin compiler format: e: file:///.../Screen.kt:42:13 Unresolved reference: xyz
    const kotlinMatch = line.match(/^e:\s*(?:file:\/\/)?(.+?):(\d+):(\d+)\s+(.+)$/);
    if (kotlinMatch) {
      const filePath = kotlinMatch[1]!;
      const lineNumber = Number(kotlinMatch[2]);
      const columnNumber = Number(kotlinMatch[3]);
      const message = kotlinMatch[4]!;
      const mapped = matchSourceLocation(filePath, lineNumber, sourceMap);
      diagnostics.push({
        id: uid("bdiag"),
        buildJobId: params.buildJobId,
        attemptId: params.attemptId,
        platform: "android",
        severity: "error",
        category: "kotlin",
        diagnosticCode: "KOTLIN_COMPILE_ERROR",
        filePath,
        lineNumber,
        columnNumber,
        componentId: mapped.componentId,
        screenId: mapped.screenId,
        message,
        suggestedFix: "Inspect the linked component expression or generated Compose property.",
        retryEligible: false,
      });
      continue;
    }

    // 2. Swift compiler format: /path/HomeView.swift:28:19: error: cannot find 'foo' in scope
    const swiftMatch = line.match(/^(.+?\.swift):(\d+):(\d+):\s*(error|warning):\s*(.+)$/);
    if (swiftMatch) {
      const filePath = swiftMatch[1]!;
      const lineNumber = Number(swiftMatch[2]);
      const columnNumber = Number(swiftMatch[3]);
      const severity = swiftMatch[4] === "warning" ? "warning" : "error";
      const message = swiftMatch[5]!;
      const mapped = matchSourceLocation(filePath, lineNumber, sourceMap);
      diagnostics.push({
        id: uid("bdiag"),
        buildJobId: params.buildJobId,
        attemptId: params.attemptId,
        platform: "ios",
        severity,
        category: "swift",
        diagnosticCode: "SWIFT_COMPILE_ERROR",
        filePath,
        lineNumber,
        columnNumber,
        componentId: mapped.componentId,
        screenId: mapped.screenId,
        message,
        suggestedFix: "Check generated SwiftUI view modifiers or variable binding types.",
        retryEligible: false,
      });
      continue;
    }

    // 3. Signing / Gradle / Xcode infrastructure patterns
    if (/Execution failed for task|FAILURE: Build failed|AAPT2|Manifest merger failed/i.test(line)) {
      diagnostics.push({
        id: uid("bdiag"),
        buildJobId: params.buildJobId,
        attemptId: params.attemptId,
        platform: params.platform,
        severity: "error",
        category: /manifest/i.test(line) ? "manifest" : "gradle",
        diagnosticCode: /manifest/i.test(line) ? "ANDROID_MANIFEST_CONFLICT" : "GRADLE_TASK_FAILURE",
        message: line,
        suggestedFix: "Review application ID, resource naming, and dependency compatibility.",
        retryEligible: false,
      });
    } else if (/Code Signing Error|Provisioning profile/i.test(line)) {
      diagnostics.push({
        id: uid("bdiag"),
        buildJobId: params.buildJobId,
        attemptId: params.attemptId,
        platform: "ios",
        severity: "error",
        category: "provisioning",
        diagnosticCode: "APPLE_SIGNING_ERROR",
        message: line,
        suggestedFix: "Verify Apple Team ID, bundle ID match, and active provisioning profile.",
        retryEligible: false,
      });
    }
  }

  return diagnostics;
}

export function buildSanitizedAIErrorExplanation(diagnostic: BuildDiagnosticRecord): {
  summary: string;
  sanitizedContextSent: Record<string, unknown>;
  recommendedSteps: string[];
} {
  const sanitizedContextSent = {
    diagnosticCode: diagnostic.diagnosticCode,
    platform: diagnostic.platform,
    category: diagnostic.category,
    lineNumber: diagnostic.lineNumber,
    componentId: diagnostic.componentId,
    screenId: diagnostic.screenId,
    sanitizedMessage: redactStringSecrets(diagnostic.message),
  };

  const steps: string[] = [diagnostic.suggestedFix];
  if (diagnostic.componentId) {
    steps.push(`Open Visual Builder and inspect component "${diagnostic.componentId}" properties/bindings.`);
  }
  if (diagnostic.category === "gradle" || diagnostic.category === "manifest") {
    steps.push("Run Build Readiness Validation to verify package identifier and resource constraints.");
  }
  if (diagnostic.category === "provisioning" || diagnostic.category === "signing") {
    steps.push("Verify an active non-expired signing profile reference is attached before creating a release build.");
  }

  return {
    summary: `[${diagnostic.diagnosticCode}] ${redactStringSecrets(diagnostic.message)}`,
    sanitizedContextSent,
    recommendedSteps: steps,
  };
}
