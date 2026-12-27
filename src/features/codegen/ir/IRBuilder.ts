import type {
  ApplicationIR,
  CompilerDiagnostic,
  CompilerOptions,
  ComponentIR,
  DependencyIR,
  NativeTarget,
  ScreenIR,
  VariableIR,
} from "@/features/codegen/core/types";
import {
  escapeKotlinString,
  escapeSwiftString,
  normalizeHex,
  sanitizeBundleId,
  sanitizePackageName,
  toCamelCase,
  toPascalCase,
  toSnakeCase,
} from "@/features/codegen/shared/safety";
import { runIntegrationDiagnostics } from "@/features/integrations/security/redaction";
import { getCompatibilityEntry } from "@/features/codegen/validation/CompatibilityMatrix";
import { resolveProps } from "@/features/editor/ops";
import { buildComponentTree, type TreeNode } from "@/features/editor/tree";
import { validateAppSchema } from "@/schemas/appSchema";
import type { AppSchema } from "@/types";

function mapVariables(app: AppSchema): VariableIR[] {
  const seen = new Set<string>();
  return app.variables.map((v) => {
    let symbol = toCamelCase(v.name, "stateVar");
    while (seen.has(symbol)) {
      symbol = `${symbol}Item`;
    }
    seen.add(symbol);

    if (v.type === "number") {
      const n = Number(v.value) || 0;
      return {
        id: v.id,
        symbol,
        name: v.name,
        type: v.type,
        kotlinType: "Int",
        swiftType: "Int",
        defaultValueLiteralKotlin: `${Math.trunc(n)}`,
        defaultValueLiteralSwift: `${Math.trunc(n)}`,
        rawValue: v.value,
      };
    }
    if (v.type === "boolean") {
      const b = v.value === "true";
      return {
        id: v.id,
        symbol,
        name: v.name,
        type: v.type,
        kotlinType: "Boolean",
        swiftType: "Bool",
        defaultValueLiteralKotlin: b ? "true" : "false",
        defaultValueLiteralSwift: b ? "true" : "false",
        rawValue: v.value,
      };
    }
    if (v.type === "list") {
      return {
        id: v.id,
        symbol,
        name: v.name,
        type: v.type,
        kotlinType: "List<String>",
        swiftType: "[String]",
        defaultValueLiteralKotlin: "emptyList()",
        defaultValueLiteralSwift: "[]",
        rawValue: v.value,
      };
    }
    return {
      id: v.id,
      symbol,
      name: v.name,
      type: v.type,
      kotlinType: "String",
      swiftType: "String",
      defaultValueLiteralKotlin: `"${escapeKotlinString(v.value)}"`,
      defaultValueLiteralSwift: `"${escapeSwiftString(v.value)}"`,
      rawValue: v.value,
    };
  });
}

function buildComponentIR(
  node: TreeNode,
  screenId: string,
  screenName: string,
  target: NativeTarget,
  diagnostics: CompilerDiagnostic[],
): ComponentIR {
  const c = node.component;
  const resolved = resolveProps(c, target);

  if (resolved.w <= 0 || resolved.h <= 0) {
    diagnostics.push({
      code: "INVALID_DIMENSION",
      severity: "warning",
      platform: target,
      screenId,
      screenName,
      componentId: c.id,
      componentName: c.name,
      message: `Component "${c.name}" has non-positive dimension (${resolved.w}x${resolved.h}); clamped to minimum safe size.`,
    });
  }

  const cap = getCompatibilityEntry(c.type);
  if (!cap) {
    diagnostics.push({
      code: "UNSUPPORTED_COMPONENT",
      severity: "error",
      platform: target,
      screenId,
      screenName,
      componentId: c.id,
      componentName: c.name,
      message: `Unregistered component type "${c.type}" on screen "${screenName}".`,
    });
  } else {
    const status = target === "android" ? cap.androidStatus : cap.iosStatus;
    if (status !== "supported") {
      diagnostics.push({
        code: status === "planned_backend" ? "REQUIRES_BACKEND_INTEGRATION" : "UNSUPPORTED_COMPONENT",
        severity: status === "planned_backend" ? "info" : "warning",
        platform: target,
        screenId,
        screenName,
        componentId: c.id,
        componentName: c.name,
        message: `${c.name} (${c.type}): ${cap.note ?? "Generated as structured UI placeholder."}`,
      });
    }
  }

  const children = node.children.map((ch) => buildComponentIR(ch, screenId, screenName, target, diagnostics));

  return {
    id: c.id,
    screenId,
    type: c.type,
    symbol: toPascalCase(c.name, "Component"),
    name: c.name,
    resolved: {
      ...resolved,
      w: Math.max(1, Math.round(resolved.w)),
      h: Math.max(1, Math.round(resolved.h)),
      x: Math.round(resolved.x),
      y: Math.round(resolved.y),
    },
    children,
    actions: c.actions ?? {},
    binding: c.binding ?? null,
    accessibilityLabel: resolved.text?.trim() || c.name,
    sourceComponent: c,
  };
}

export function buildApplicationIR(
  rawApp: AppSchema,
  target: NativeTarget,
  options: CompilerOptions,
): ApplicationIR {
  const diagnostics: CompilerDiagnostic[] = [];
  const pkgCheck = sanitizePackageName(options.packageName);
  const bundleCheck = sanitizeBundleId(options.bundleId);

  if (target === "android" && !pkgCheck.valid) {
    diagnostics.push({
      code: "INVALID_APPLICATION_ID",
      severity: "warning",
      platform: "android",
      message: `Adjusted invalid Android package name "${options.packageName}" -> "${pkgCheck.value}".`,
    });
  }
  if (target === "ios" && !bundleCheck.valid) {
    diagnostics.push({
      code: "INVALID_APPLICATION_ID",
      severity: "warning",
      platform: "ios",
      message: `Adjusted invalid iOS bundle identifier "${options.bundleId}" -> "${bundleCheck.value}".`,
    });
  }

  const schemaValid = validateAppSchema(rawApp);
  if (!schemaValid.ok) {
    diagnostics.push({
      code: "UNSUPPORTED_LAYOUT",
      severity: "error",
      platform: target,
      message: `Schema validation issue: ${schemaValid.error}`,
    });
  }

  const app = schemaValid.ok ? schemaValid.data : structuredClone(rawApp);
  if (app.integrations) {
    for (const d of runIntegrationDiagnostics(app.integrations)) {
      diagnostics.push({
        code: d.code === "SECURITY_WARNING" ? "REQUIRES_BACKEND_INTEGRATION" : "REQUIRES_BACKEND_INTEGRATION",
        severity: d.severity === "error" ? "warning" : d.severity,
        platform: target,
        message: `[Integration: ${d.targetName}] ${d.message}`,
        suggestion: d.remediation,
      });
    }
  }
  const screenIds = new Set(app.screens.map((s) => s.id));
  const usedRoutes = new Set<string>();

  const screens: ScreenIR[] = app.screens.map((scr, idx) => {
    let basePascal = toPascalCase(scr.name, `Screen${idx + 1}`);
    let routeStr = toSnakeCase(scr.name, `screen_${idx + 1}`);
    while (usedRoutes.has(routeStr)) {
      routeStr = `${routeStr}_${idx + 1}`;
      basePascal = `${basePascal}${idx + 1}`;
    }
    usedRoutes.add(routeStr);

    const tree = buildComponentTree(scr.components);
    const rootComponents = tree.map((node) => buildComponentIR(node, scr.id, scr.name, target, diagnostics));

    // Semantic check for navigation actions inside screen
    for (const cmp of scr.components) {
      const clickAct = cmp.actions?.onClick;
      if (clickAct?.type === "navigate" && !screenIds.has(clickAct.screenId)) {
        diagnostics.push({
          code: "INVALID_ROUTE",
          severity: "error",
          platform: target,
          screenId: scr.id,
          screenName: scr.name,
          componentId: cmp.id,
          componentName: cmp.name,
          message: `Action on "${cmp.name}" navigates to missing screen "${clickAct.screenId}".`,
          suggestion: "Update navigation target in Actions Inspector before release.",
        });
      }
    }

    return {
      id: scr.id,
      name: scr.name,
      routeSymbol: basePascal,
      routeString: routeStr,
      composableName: `${basePascal}Screen`,
      swiftViewName: `${basePascal}View`,
      rootComponents,
    };
  });

  const variables = mapVariables(app);
  const dependencies: DependencyIR[] =
    target === "android"
      ? [
          { platform: "android", name: "Jetpack Compose BOM", coordinate: "androidx.compose:compose-bom", version: "2024.12.01", purpose: "Material 3 declarative UI" },
          { platform: "android", name: "Navigation Compose", coordinate: "androidx.navigation:navigation-compose", version: "2.8.5", purpose: "Type-safe NavHost routing" },
          { platform: "android", name: "Lifecycle ViewModel Compose", coordinate: "androidx.lifecycle:lifecycle-viewmodel-compose", version: "2.8.7", purpose: "AppStateViewModel reactive state" },
        ]
      : [
          { platform: "ios", name: "SwiftUI", coordinate: "Apple System Framework", version: `iOS ${options.iosDeploymentTarget ?? "17.0"}+`, purpose: "Declarative Apple UI & NavigationStack" },
          { platform: "ios", name: "Foundation", coordinate: "Apple System Framework", version: `iOS ${options.iosDeploymentTarget ?? "17.0"}+`, purpose: "Observable state and value formatting" },
        ];

  return {
    id: app.initialScreenId,
    name: options.applicationName || app.name,
    target,
    packageName: pkgCheck.value,
    bundleId: bundleCheck.value,
    versionName: options.versionName ?? "1.0.0",
    buildNumber: options.buildNumber ?? 1,
    minSdk: options.minSdk ?? 26,
    targetSdk: options.targetSdk ?? 35,
    compileSdk: options.compileSdk ?? 35,
    iosDeploymentTarget: options.iosDeploymentTarget ?? "17.0",
    theme: {
      mode: app.theme.mode,
      primaryHex: normalizeHex(app.theme.primary, "#8B5CF6"),
      font: app.theme.font || "Geist",
    },
    initialScreenId: screenIds.has(app.initialScreenId) ? app.initialScreenId : (screens[0]?.id ?? ""),
    screens,
    variables,
    dependencies,
    diagnostics,
    integrations: app.integrations,
  };
}
