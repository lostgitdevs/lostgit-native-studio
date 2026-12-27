import type { ApplicationIntegrations } from "@/features/integrations/types";
import type { ActionEvent, AppComponent, ComponentAction, ComponentProps, ComponentType, DataBinding, Platform } from "@/types";

export type NativeTarget = Platform;
export type ExportTarget = "android" | "ios" | "both";

export type DiagnosticSeverity = "error" | "warning" | "info" | "suggestion";

export type DiagnosticCode =
  | "UNSUPPORTED_COMPONENT"
  | "INVALID_APPLICATION_ID"
  | "MISSING_SCREEN"
  | "INVALID_ROUTE"
  | "INVALID_ASSET_REFERENCE"
  | "UNSUPPORTED_LAYOUT"
  | "INVALID_DIMENSION"
  | "UNRESOLVED_VARIABLE"
  | "INVALID_EXPRESSION"
  | "UNSUPPORTED_ACTION"
  | "MISSING_APPLICATION_ICON"
  | "INVALID_PLATFORM_OVERRIDE"
  | "INCOMPATIBLE_DEPENDENCY"
  | "NATIVE_TOOLCHAIN_UNAVAILABLE"
  | "REQUIRES_BACKEND_INTEGRATION";

export interface CompilerDiagnostic {
  code: DiagnosticCode;
  severity: DiagnosticSeverity;
  platform: NativeTarget | "both";
  message: string;
  screenId?: string;
  screenName?: string;
  componentId?: string;
  componentName?: string;
  filePath?: string;
  suggestion?: string;
}

export interface GeneratedSourceLocation {
  componentId: string;
  screenId: string;
  platform: NativeTarget;
  filePath: string;
  startLine: number;
  endLine: number;
}

export interface DependencyIR {
  platform: NativeTarget;
  name: string;
  coordinate: string;
  version: string;
  purpose: string;
}

export interface GeneratedFile {
  path: string;
  language: "kotlin" | "swift" | "xml" | "json" | "toml" | "yaml" | "markdown" | "plaintext";
  platform: NativeTarget | "shared" | "docs";
  content: string;
  editable?: boolean;
  generatedBy: string;
}

export interface VariableIR {
  id: string;
  symbol: string;
  name: string;
  type: "string" | "number" | "boolean" | "list";
  kotlinType: string;
  swiftType: string;
  defaultValueLiteralKotlin: string;
  defaultValueLiteralSwift: string;
  rawValue: string;
}

export interface ComponentIR {
  id: string;
  screenId: string;
  type: ComponentType;
  symbol: string;
  name: string;
  resolved: Required<Pick<ComponentProps, "x" | "y" | "w" | "h">> & Partial<ComponentProps>;
  children: ComponentIR[];
  actions: Partial<Record<ActionEvent, ComponentAction>>;
  binding: DataBinding | null;
  accessibilityLabel: string;
  sourceComponent: AppComponent;
}

export interface ScreenIR {
  id: string;
  name: string;
  routeSymbol: string;
  routeString: string;
  composableName: string;
  swiftViewName: string;
  rootComponents: ComponentIR[];
}

export interface ApplicationIR {
  id: string;
  name: string;
  target: NativeTarget;
  packageName: string;
  bundleId: string;
  versionName: string;
  buildNumber: number;
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  iosDeploymentTarget: string;
  theme: {
    mode: "light" | "dark";
    primaryHex: string;
    font: string;
  };
  initialScreenId: string;
  screens: ScreenIR[];
  variables: VariableIR[];
  dependencies: DependencyIR[];
  diagnostics: CompilerDiagnostic[];
  integrations?: ApplicationIntegrations;
}

export interface CompilerOptions {
  target: ExportTarget;
  applicationName: string;
  packageName: string;
  bundleId: string;
  versionName?: string;
  buildNumber?: number;
  minSdk?: number;
  targetSdk?: number;
  compileSdk?: number;
  iosDeploymentTarget?: string;
  strictMode?: boolean;
  includeComments?: boolean;
  includeTests?: boolean;
  includeDocs?: boolean;
}

export interface CompilerResult {
  success: boolean;
  compilerVersion: string;
  durationMs: number;
  files: GeneratedFile[];
  androidIR: ApplicationIR | null;
  iosIR: ApplicationIR | null;
  diagnostics: CompilerDiagnostic[];
  sourceMap: GeneratedSourceLocation[];
  dependencies: DependencyIR[];
  manifestJson: string;
}
