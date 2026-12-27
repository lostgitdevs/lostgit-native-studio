import type {
  ApplicationIR,
  ComponentIR,
  GeneratedFile,
  GeneratedSourceLocation,
  ScreenIR,
} from "@/features/codegen/core/types";
import { generateIOSBackendFiles } from "@/features/codegen/ios/IOSBackendGenerator";
import { CodeWriter } from "@/features/codegen/shared/CodeWriter";
import { escapeSwiftString, normalizeHex, toCamelCase, toPascalCase } from "@/features/codegen/shared/safety";
import type { ComponentAction } from "@/types";

function swiftColorLiteral(hex: string | undefined, fallback = "#8B5CF6"): string {
  const clean = normalizeHex(hex, fallback);
  return `Color(hex: "${clean}")`;
}

function buildSwiftActionBody(action: ComponentAction | undefined, ir: ApplicationIR): string {
  if (!action || action.type === "none") return "/* no-op */";
  switch (action.type) {
    case "navigate": {
      const target = ir.screens.find((s) => s.id === action.screenId);
      if (!target) return `/* missing target screen ${escapeSwiftString(action.screenId)} */`;
      return `state.navigate(to: .${toCamelCase(target.routeSymbol)})`;
    }
    case "goBack":
      return `state.goBack()`;
    case "setVariable": {
      const v = ir.variables.find((item) => item.name === action.name);
      const sym = v?.symbol ?? toCamelCase(action.name);
      if (action.operation === "increment") {
        return `state.incrementInt("${escapeSwiftString(sym)}", by: ${Number(action.value) || 1})`;
      }
      if (action.operation === "decrement") {
        return `state.decrementInt("${escapeSwiftString(sym)}", by: ${Number(action.value) || 1})`;
      }
      return `state.setVar("${escapeSwiftString(sym)}", value: "${escapeSwiftString(action.value)}")`;
    }
    case "toast":
      return `state.showBanner("${escapeSwiftString(action.message)}")`;
    case "workflow":
      return `state.showBanner("Workflow ${escapeSwiftString(action.workflowId)} requires Phase 08 backend")`;
    case "openUrl":
      return `state.showBanner("External link: ${escapeSwiftString(action.url)}")`;
  }
}

function emitSwiftComponent(
  w: CodeWriter,
  cmp: ComponentIR,
  ir: ApplicationIR,
  screen: ScreenIR,
  filePath: string,
  sourceMap: GeneratedSourceLocation[],
  indent: string,
): void {
  const p = cmp.resolved;
  if (p.hidden) {
    w.line(`${indent}// Hidden on iOS: ${cmp.name}`);
    return;
  }

  w.trackComponent(
    sourceMap,
    { componentId: cmp.id, screenId: screen.id, platform: "ios", filePath },
    () => {
      const label = escapeSwiftString(p.text ?? cmp.name);
      const a11y = escapeSwiftString(cmp.accessibilityLabel);
      const radius = p.radius ?? 16;

      const boundVar =
        cmp.binding?.kind === "variable"
          ? ir.variables.find((v) => v.name === cmp.binding?.value)
          : undefined;

      const textArg = boundVar ? `"\\(state.${boundVar.symbol})"` : `"${label}"`;

      switch (cmp.type) {
        case "heading":
          w.line(`${indent}Text(${textArg})`);
          w.line(`${indent}    .font(.system(size: ${p.fontSize ?? 24}, weight: .bold))`);
          w.line(`${indent}    .foregroundStyle(${p.color ? swiftColorLiteral(p.color) : ".primary"})`);
          w.line(`${indent}    .accessibilityLabel("${a11y}")`);
          break;

        case "text":
          w.line(`${indent}Text(${textArg})`);
          w.line(`${indent}    .font(.system(size: ${p.fontSize ?? 14}))`);
          w.line(`${indent}    .foregroundStyle(${p.color ? swiftColorLiteral(p.color) : ".secondary"})`);
          break;

        case "button":
        case "payment": {
          const actionCall = buildSwiftActionBody(cmp.actions.onClick, ir);
          w.line(`${indent}Button(action: { ${actionCall} }) {`);
          w.line(`${indent}    Text(${textArg})`);
          w.line(`${indent}        .fontWeight(.semibold)`);
          w.line(`${indent}        .frame(maxWidth: .infinity)`);
          w.line(`${indent}        .frame(height: ${p.h})`);
          w.line(`${indent}        .background(${swiftColorLiteral(p.background, ir.theme.primaryHex)})`);
          w.line(`${indent}        .foregroundStyle(${swiftColorLiteral(p.color, "#FFFFFF")})`);
          w.line(`${indent}        .clipShape(RoundedRectangle(cornerRadius: ${radius}, style: .continuous))`);
          w.line(`${indent}}`);
          w.line(`${indent}.accessibilityLabel("${a11y}")`);
          break;
        }

        case "input":
        case "password": {
          const fieldProp = `field_${cmp.id.slice(-4).replace(/[^a-zA-Z0-9]/g, "0")}`;
          const ctrl = cmp.type === "password" ? "SecureField" : "TextField";
          w.line(`${indent}${ctrl}("${escapeSwiftString(p.placeholder ?? label)}", text: $localInputs["${fieldProp}", default: ""])`);
          w.line(`${indent}    .textFieldStyle(.roundedBorder)`);
          w.line(`${indent}    .accessibilityLabel("${a11y}")`);
          break;
        }

        case "switch":
        case "checkbox":
          w.line(`${indent}Toggle("${label}", isOn: $localToggles["${cmp.id}", default: ${cmp.type === "switch" ? "true" : "false"}])`);
          break;

        case "slider":
          w.line(`${indent}Slider(value: $localSliders["${cmp.id}", default: 0.5])`);
          break;

        case "divider":
          w.line(`${indent}Divider()`);
          break;

        case "spacer":
          w.line(`${indent}Spacer().frame(height: ${p.h})`);
          break;

        case "appbar":
          w.line(`${indent}// Navigation title applied via .navigationTitle("${label}")`);
          break;

        case "bottomnav":
          w.line(`${indent}HStack(spacing: 12) {`);
          (p.items ?? ["Home", "Explore", "Profile"]).forEach((item, idx) => {
            const targetScreen = ir.screens[idx] ?? screen;
            w.line(`${indent}    Button("${escapeSwiftString(item)}") { state.navigate(to: .${toCamelCase(targetScreen.routeSymbol)}) }`);
            w.line(`${indent}        .frame(maxWidth: .infinity)`);
          });
          w.line(`${indent}}`);
          w.line(`${indent}.padding(.vertical, 8)`);
          break;

        case "row":
          w.line(`${indent}HStack(spacing: ${p.gap ?? 8}) {`);
          cmp.children.forEach((ch) => emitSwiftComponent(w, ch, ir, screen, filePath, sourceMap, `${indent}    `));
          w.line(`${indent}}`);
          break;

        case "column":
        case "scroll":
        case "container":
        case "safearea":
        case "card": {
          const isCard = cmp.type === "card";
          w.line(`${indent}VStack(alignment: .leading, spacing: ${p.gap ?? 8}) {`);
          if (cmp.children.length === 0 && isCard) {
            w.line(`${indent}    Text("${label}").font(.headline)`);
          } else {
            cmp.children.forEach((ch) => emitSwiftComponent(w, ch, ir, screen, filePath, sourceMap, `${indent}    `));
          }
          w.line(`${indent}}`);
          if (isCard) {
            w.line(`${indent}.padding(${p.padding ?? 14})`);
            w.line(`${indent}.frame(maxWidth: .infinity, alignment: .leading)`);
            w.line(`${indent}.background(${swiftColorLiteral(p.background, ir.theme.mode === "dark" ? "#18181B" : "#F4F4F5")})`);
            w.line(`${indent}.clipShape(RoundedRectangle(cornerRadius: ${radius}, style: .continuous))`);
          }
          break;
        }

        case "list":
          w.line(`${indent}VStack(alignment: .leading, spacing: 6) {`);
          (p.items ?? ["First item", "Second item"]).forEach((item) => {
            w.line(`${indent}    Text("• ${escapeSwiftString(item)}").frame(maxWidth: .infinity, alignment: .leading)`);
          });
          w.line(`${indent}}`);
          break;

        case "image":
          w.line(`${indent}RoundedRectangle(cornerRadius: ${radius}, style: .continuous)`);
          w.line(`${indent}    .fill(Color.secondary.opacity(0.18))`);
          w.line(`${indent}    .frame(height: ${p.h})`);
          w.line(`${indent}    .overlay(Text("${label}").font(.caption))`);
          w.line(`${indent}    .accessibilityLabel("${a11y}")`);
          break;

        default:
          w.line(`${indent}RoundedRectangle(cornerRadius: ${radius}, style: .continuous)`);
          w.line(`${indent}    .fill(Color.secondary.opacity(0.12))`);
          w.line(`${indent}    .frame(height: ${p.h})`);
          w.line(`${indent}    .overlay(Text("${label}").font(.subheadline))`);
          break;
      }
    },
  );
}

export function generateIOSProject(
  ir: ApplicationIR,
  opts: { includeComments?: boolean; includeTests?: boolean } = {},
): { files: GeneratedFile[]; sourceMap: GeneratedSourceLocation[] } {
  const targetName = toPascalCase(ir.name, "LostGitIOSApp").replace(/[^a-zA-Z0-9]/g, "") || "LostGitIOSApp";
  const srcRoot = `ios/${targetName}`;
  const files: GeneratedFile[] = [];
  const sourceMap: GeneratedSourceLocation[] = [];

  const pushFile = (path: string, language: GeneratedFile["language"], content: string, editable = false) => {
    files.push({
      path,
      language,
      platform: "ios",
      content,
      editable,
      generatedBy: "LostGitIOSGenerator/1.0",
    });
  };

  // 1. Swift Package Manager + XcodeGen Configuration (Zero fabricated project.pbxproj binary/UUID hacks)
  pushFile(
    "ios/Package.swift",
    "swift",
    `// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "${targetName}",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "${targetName}", targets: ["${targetName}"])
    ],
    targets: [
        .target(name: "${targetName}", path: "${targetName}"),
        .testTarget(name: "${targetName}Tests", dependencies: ["${targetName}"], path: "${targetName}Tests")
    ]
)
`,
  );

  pushFile(
    "ios/project.yml",
    "yaml",
    `# Run \`xcodegen generate\` on macOS to produce ${targetName}.xcodeproj
name: ${targetName}
options:
  bundleIdPrefix: ${ir.bundleId}
  deploymentTarget:
    iOS: "${ir.iosDeploymentTarget}"
targets:
  ${targetName}:
    type: application
    platform: iOS
    sources:
      - path: ${targetName}
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: ${ir.bundleId}
        MARKETING_VERSION: ${ir.versionName}
        CURRENT_PROJECT_VERSION: ${ir.buildNumber}
        SWIFT_VERSION: "5.10"
  ${targetName}Tests:
    type: bundle.unit-test
    platform: iOS
    sources:
      - path: ${targetName}Tests
    dependencies:
      - target: ${targetName}
`,
  );

  // 2. Theme System
  pushFile(
    `${srcRoot}/Theme/AppTheme.swift`,
    "swift",
    `import SwiftUI

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&int)
        let r = Double((int >> 16) & 0xFF) / 255.0
        let g = Double((int >> 8) & 0xFF) / 255.0
        let b = Double(int & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: 1.0)
    }
}

enum AppTheme {
    static let primary = ${swiftColorLiteral(ir.theme.primaryHex)}
    static let defaultDarkMode = ${ir.theme.mode === "dark" ? "true" : "false"}
}
`,
  );

  // 3. Reactive AppState (@MainActor ObservableObject)
  const varDecls = ir.variables
    .map((v) => `    @Published var ${v.symbol}: ${v.swiftType} = ${v.defaultValueLiteralSwift}`)
    .join("\n");

  const incCases = ir.variables
    .filter((v) => v.type === "number")
    .map((v) => `        case "${v.symbol}": ${v.symbol} += delta`)
    .join("\n");

  const decCases = ir.variables
    .filter((v) => v.type === "number")
    .map((v) => `        case "${v.symbol}": ${v.symbol} = max(0, ${v.symbol} - delta)`)
    .join("\n");

  pushFile(
    `${srcRoot}/State/AppState.swift`,
    "swift",
    `import Foundation
import SwiftUI

@MainActor
final class AppState: ObservableObject {
${varDecls || "    @Published var ready: Bool = true"}
    @Published var navigationPath: [AppRoute] = []
    @Published var bannerMessage: String? = nil

    func navigate(to route: AppRoute) {
        navigationPath.append(route)
    }

    func goBack() {
        if !navigationPath.isEmpty {
            navigationPath.removeLast()
        }
    }

    func incrementInt(_ symbol: String, by delta: Int = 1) {
        switch symbol {
${incCases || "        default: break"}
        default: break
        }
    }

    func decrementInt(_ symbol: String, by delta: Int = 1) {
        switch symbol {
${decCases || "        default: break"}
        default: break
        }
    }

    func setVar(_ symbol: String, value: String) {
        bannerMessage = "Updated \\(symbol) = \\(value)"
    }

    func showBanner(_ message: String) {
        bannerMessage = message
    }
}
`,
  );

  // 4. Navigation Routes & Router
  const routeCases = ir.screens.map((s) => `    case ${toCamelCase(s.routeSymbol)}`).join("\n");
  const routeSwitch = ir.screens
    .map((s) => `        case .${toCamelCase(s.routeSymbol)}:\n            ${s.swiftViewName}(state: state)`)
    .join("\n");
  const initialScreen = ir.screens.find((s) => s.id === ir.initialScreenId) ?? ir.screens[0];

  pushFile(
    `${srcRoot}/Navigation/AppRoute.swift`,
    "swift",
    `import Foundation

enum AppRoute: Hashable {
${routeCases}
}
`,
  );

  pushFile(
    `${srcRoot}/Navigation/AppRouter.swift`,
    "swift",
    `import SwiftUI

struct AppRouter: View {
    @ObservedObject var state: AppState

    var body: some View {
        NavigationStack(path: $state.navigationPath) {
            ${initialScreen?.swiftViewName ?? "HomeView"}(state: state)
                .navigationDestination(for: AppRoute.self) { route in
                    destinationView(for: route)
                }
        }
        .overlay(alignment: .bottom) {
            if let message = state.bannerMessage {
                Text(message)
                    .font(.footnote.weight(.medium))
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(.ultraThinMaterial)
                    .clipShape(Capsule())
                    .padding(.bottom, 20)
                    .onTapGesture { state.bannerMessage = nil }
            }
        }
    }

    @ViewBuilder
    private func destinationView(for route: AppRoute) -> some View {
        switch route {
${routeSwitch}
        }
    }
}
`,
  );

  // 5. App Entry Point
  pushFile(
    `${srcRoot}/${targetName}App.swift`,
    "swift",
    `import SwiftUI

@main
struct ${targetName}App: App {
    @StateObject private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            AppRouter(state: appState)
                .preferredColorScheme(AppTheme.defaultDarkMode ? .dark : .light)
        }
    }
}
`,
  );

  // 6. Individual Screen Views with Source Maps
  for (const screen of ir.screens) {
    const filePath = `${srcRoot}/Views/Screens/${screen.swiftViewName}.swift`;
    const w = new CodeWriter();
    if (opts.includeComments !== false) {
      w.line(`// Generated deterministically by LostGit Native Studio Compiler from "${ir.name}"`);
    }
    w.line("import SwiftUI");
    w.line("");
    w.line(`struct ${screen.swiftViewName}: View {`);
    w.line("    @ObservedObject var state: AppState");
    w.line("    @State private var localInputs: [String: String] = [:]");
    w.line("    @State private var localToggles: [String: Bool] = [:]");
    w.line("    @State private var localSliders: [String: Double] = [:]");
    w.line("");
    w.line("    var body: some View {");
    w.line("        ScrollView {");
    w.line("            VStack(alignment: .leading, spacing: 12) {");

    for (const cmp of screen.rootComponents) {
      emitSwiftComponent(w, cmp, ir, screen, filePath, sourceMap, "                ");
    }

    w.line("            }");
    w.line("            .padding(16)");
    w.line("        }");
    w.line(`        .navigationTitle("${escapeSwiftString(screen.name)}")`);
    w.line("    }");
    w.line("}");
    w.line("");
    w.line("#Preview {");
    w.line("    NavigationStack {");
    w.line(`        ${screen.swiftViewName}(state: AppState())`);
    w.line("    }");
    w.line("}");
    pushFile(filePath, "swift", w.toString());
  }

  // 7. Resources & Custom Extension Zone
  pushFile(
    `${srcRoot}/Resources/Assets.xcassets/Contents.json`,
    "json",
    JSON.stringify({ info: { author: "xcode", version: 1 } }, null, 2),
  );
  pushFile(
    `${srcRoot}/Resources/Assets.xcassets/AppIcon.appiconset/Contents.json`,
    "json",
    JSON.stringify(
      {
        images: [{ idiom: "universal", platform: "ios", size: "1024x1024" }],
        info: { author: "xcode", version: 1 },
      },
      null,
      2,
    ),
  );
  pushFile(
    `${srcRoot}/Custom/CustomExtensions.swift`,
    "swift",
    `import Foundation

// User-owned extension zone: preserved across visual regenerations inside LostGit Studio.
enum CustomExtensions {
    static let appDisplayName = "${escapeSwiftString(ir.name)}"
}
`,
    true,
  );

  // 7b. Phase 08 Native Networking, Data Models & Customer Auth
  for (const backendFile of generateIOSBackendFiles(ir.integrations, srcRoot)) {
    files.push(backendFile);
  }

  // 8. XCTest Suite
  if (opts.includeTests !== false) {
    const firstNum = ir.variables.find((v) => v.type === "number");
    pushFile(
      `ios/${targetName}Tests/AppStateTests.swift`,
      "swift",
      `import XCTest
@testable import ${targetName}

@MainActor
final class AppStateTests: XCTestCase {
    func testStateAndNavigation() {
        let state = AppState()
        state.showBanner("Added to cart")
        XCTAssertEqual(state.bannerMessage, "Added to cart")
${
  firstNum
    ? `        let before = state.${firstNum.symbol}
        state.incrementInt("${firstNum.symbol}", by: 1)
        XCTAssertEqual(state.${firstNum.symbol}, before + 1)`
    : `        XCTAssertTrue(state.ready)`
}
    }
}
`,
    );
  }

  pushFile(
    "ios/.gitignore",
    "plaintext",
    `.DS_Store
build/
DerivedData/
.swiftpm/
*.xcuserstate
`,
  );

  return { files, sourceMap };
}
