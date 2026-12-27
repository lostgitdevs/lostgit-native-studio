import type {
  ApplicationIR,
  ComponentIR,
  GeneratedFile,
  GeneratedSourceLocation,
  ScreenIR,
} from "@/features/codegen/core/types";
import { generateAndroidBackendFiles } from "@/features/codegen/android/AndroidBackendGenerator";
import { CodeWriter } from "@/features/codegen/shared/CodeWriter";
import { escapeKotlinString, escapeXml, normalizeHex, toCamelCase } from "@/features/codegen/shared/safety";
import type { ComponentAction } from "@/types";

function ktColorLiteral(hex: string | undefined, fallback = "#8B5CF6"): string {
  const clean = normalizeHex(hex, fallback).slice(1);
  return `Color(0xFF${clean})`;
}

function buildKotlinActionBody(action: ComponentAction | undefined, ir: ApplicationIR): string {
  if (!action || action.type === "none") return "/* no-op */";
  switch (action.type) {
    case "navigate": {
      const target = ir.screens.find((s) => s.id === action.screenId);
      if (!target) return `/* missing target screen ${escapeKotlinString(action.screenId)} */`;
      return `navController.navigate(Routes.${target.routeSymbol}.route)`;
    }
    case "goBack":
      return `navController.popBackStack()`;
    case "setVariable": {
      const v = ir.variables.find((item) => item.name === action.name);
      const sym = v?.symbol ?? toCamelCase(action.name);
      if (action.operation === "increment") {
        return `appState.incrementInt("${escapeKotlinString(sym)}", ${Number(action.value) || 1})`;
      }
      if (action.operation === "decrement") {
        return `appState.decrementInt("${escapeKotlinString(sym)}", ${Number(action.value) || 1})`;
      }
      return `appState.setVar("${escapeKotlinString(sym)}", "${escapeKotlinString(action.value)}")`;
    }
    case "toast":
      return `appState.showBanner("${escapeKotlinString(action.message)}")`;
    case "workflow":
      return `appState.showBanner("Workflow ${escapeKotlinString(action.workflowId)} requires Phase 08 backend")`;
    case "openUrl":
      return `appState.showBanner("External link: ${escapeKotlinString(action.url)}")`;
  }
}

function emitComposeComponent(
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
    w.line(`${indent}// Hidden on Android: ${cmp.name}`);
    return;
  }

  w.trackComponent(
    sourceMap,
    { componentId: cmp.id, screenId: screen.id, platform: "android", filePath },
    () => {
      const label = escapeKotlinString(p.text ?? cmp.name);
      const a11y = escapeKotlinString(cmp.accessibilityLabel);
      const radius = p.radius ?? 12;

      const boundVar =
        cmp.binding?.kind === "variable"
          ? ir.variables.find((v) => v.name === cmp.binding?.value)
          : undefined;

      const textExpr = boundVar
        ? `uiState.${boundVar.symbol}.toString()`
        : `"${label}"`;

      switch (cmp.type) {
        case "heading":
          w.line(`${indent}Text(`);
          w.line(`${indent}    text = ${textExpr},`);
          w.line(`${indent}    fontSize = ${p.fontSize ?? 24}.sp,`);
          w.line(`${indent}    fontWeight = FontWeight.Bold,`);
          w.line(`${indent}    color = ${p.color ? ktColorLiteral(p.color) : "MaterialTheme.colorScheme.onBackground"},`);
          w.line(`${indent}    modifier = Modifier.semantics { contentDescription = "${a11y}" }`);
          w.line(`${indent})`);
          break;

        case "text":
          w.line(`${indent}Text(`);
          w.line(`${indent}    text = ${textExpr},`);
          w.line(`${indent}    fontSize = ${p.fontSize ?? 14}.sp,`);
          w.line(`${indent}    color = ${p.color ? ktColorLiteral(p.color) : "MaterialTheme.colorScheme.onSurfaceVariant"}`);
          w.line(`${indent})`);
          break;

        case "button":
        case "payment": {
          const actionCall = buildKotlinActionBody(cmp.actions.onClick, ir);
          w.line(`${indent}Button(`);
          w.line(`${indent}    onClick = { ${actionCall} },`);
          w.line(`${indent}    modifier = Modifier.fillMaxWidth().height(${p.h}.dp).semantics { contentDescription = "${a11y}" },`);
          w.line(`${indent}    shape = RoundedCornerShape(${radius}.dp),`);
          w.line(`${indent}    colors = ButtonDefaults.buttonColors(`);
          w.line(`${indent}        containerColor = ${ktColorLiteral(p.background, ir.theme.primaryHex)},`);
          w.line(`${indent}        contentColor = ${ktColorLiteral(p.color, "#FFFFFF")}`);
          w.line(`${indent}    )`);
          w.line(`${indent}) {`);
          w.line(`${indent}    Text(text = ${textExpr})`);
          w.line(`${indent}}`);
          break;
        }

        case "input":
        case "password": {
          const fieldVar = toCamelCase(cmp.name, "field") + "_" + cmp.id.slice(-4);
          w.line(`${indent}var ${fieldVar} by rememberSaveable { mutableStateOf("") }`);
          w.line(`${indent}OutlinedTextField(`);
          w.line(`${indent}    value = ${fieldVar},`);
          w.line(`${indent}    onValueChange = { ${fieldVar} = it },`);
          w.line(`${indent}    label = { Text("${label}") },`);
          w.line(`${indent}    placeholder = { Text("${escapeKotlinString(p.placeholder ?? "")}") },`);
          if (cmp.type === "password") {
            w.line(`${indent}    visualTransformation = PasswordVisualTransformation(),`);
          }
          w.line(`${indent}    modifier = Modifier.fillMaxWidth(),`);
          w.line(`${indent}    shape = RoundedCornerShape(${radius}.dp)`);
          w.line(`${indent})`);
          break;
        }

        case "switch": {
          const swVar = `sw_${cmp.id.slice(-5).replace(/[^a-zA-Z0-9]/g, "0")}`;
          w.line(`${indent}var ${swVar} by rememberSaveable { mutableStateOf(true) }`);
          w.line(`${indent}Row(`);
          w.line(`${indent}    modifier = Modifier.fillMaxWidth(),`);
          w.line(`${indent}    horizontalArrangement = Arrangement.SpaceBetween,`);
          w.line(`${indent}    verticalAlignment = Alignment.CenterVertically`);
          w.line(`${indent}) {`);
          w.line(`${indent}    Text("${label}")`);
          w.line(`${indent}    Switch(checked = ${swVar}, onCheckedChange = { ${swVar} = it })`);
          w.line(`${indent}}`);
          break;
        }

        case "checkbox": {
          const cbVar = `cb_${cmp.id.slice(-5).replace(/[^a-zA-Z0-9]/g, "0")}`;
          w.line(`${indent}var ${cbVar} by rememberSaveable { mutableStateOf(false) }`);
          w.line(`${indent}Row(verticalAlignment = Alignment.CenterVertically) {`);
          w.line(`${indent}    Checkbox(checked = ${cbVar}, onCheckedChange = { ${cbVar} = it })`);
          w.line(`${indent}    Spacer(Modifier.width(8.dp))`);
          w.line(`${indent}    Text("${label}")`);
          w.line(`${indent}}`);
          break;
        }

        case "slider": {
          const slVar = `sl_${cmp.id.slice(-5).replace(/[^a-zA-Z0-9]/g, "0")}`;
          w.line(`${indent}var ${slVar} by rememberSaveable { mutableFloatStateOf(0.5f) }`);
          w.line(`${indent}Slider(value = ${slVar}, onValueChange = { ${slVar} = it }, modifier = Modifier.fillMaxWidth())`);
          break;
        }

        case "divider":
          w.line(`${indent}HorizontalDivider(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp))`);
          break;

        case "spacer":
          w.line(`${indent}Spacer(modifier = Modifier.height(${p.h}.dp))`);
          break;

        case "appbar":
          w.line(`${indent}TopAppBar(title = { Text("${label}") })`);
          break;

        case "bottomnav":
          w.line(`${indent}NavigationBar {`);
          (p.items ?? ["Home", "Explore", "Profile"]).forEach((item, idx) => {
            const targetScreen = ir.screens[idx] ?? screen;
            w.line(`${indent}    NavigationBarItem(`);
            w.line(`${indent}        selected = ${idx === (p.active ?? 0)},`);
            w.line(`${indent}        onClick = { navController.navigate(Routes.${targetScreen.routeSymbol}.route) },`);
            w.line(`${indent}        icon = { Icon(Icons.Default.Circle, contentDescription = "${escapeKotlinString(item)}") },`);
            w.line(`${indent}        label = { Text("${escapeKotlinString(item)}") }`);
            w.line(`${indent}    )`);
          });
          w.line(`${indent}}`);
          break;

        case "row":
          w.line(`${indent}Row(`);
          w.line(`${indent}    modifier = Modifier.fillMaxWidth().padding(${p.padding ?? 8}.dp),`);
          w.line(`${indent}    horizontalArrangement = Arrangement.spacedBy(${p.gap ?? 8}.dp)`);
          w.line(`${indent}) {`);
          cmp.children.forEach((ch) => emitComposeComponent(w, ch, ir, screen, filePath, sourceMap, `${indent}    `));
          w.line(`${indent}}`);
          break;

        case "column":
        case "scroll":
        case "container":
        case "safearea":
        case "card": {
          const isCard = cmp.type === "card";
          if (isCard) {
            w.line(`${indent}Card(`);
            w.line(`${indent}    modifier = Modifier.fillMaxWidth(),`);
            w.line(`${indent}    shape = RoundedCornerShape(${radius}.dp),`);
            w.line(`${indent}    colors = CardDefaults.cardColors(containerColor = ${ktColorLiteral(p.background, ir.theme.mode === "dark" ? "#18181B" : "#F4F4F5")})`);
            w.line(`${indent}) {`);
            w.line(`${indent}    Column(modifier = Modifier.padding(${p.padding ?? 14}.dp), verticalArrangement = Arrangement.spacedBy(${p.gap ?? 8}.dp)) {`);
          } else {
            w.line(`${indent}Column(modifier = Modifier.fillMaxWidth().padding(${p.padding ?? 8}.dp), verticalArrangement = Arrangement.spacedBy(${p.gap ?? 8}.dp)) {`);
          }
          if (cmp.children.length === 0 && isCard) {
            w.line(`${indent}        Text("${label}", fontWeight = FontWeight.Medium)`);
          } else {
            const innerIndent = isCard ? `${indent}        ` : `${indent}    `;
            cmp.children.forEach((ch) => emitComposeComponent(w, ch, ir, screen, filePath, sourceMap, innerIndent));
          }
          if (isCard) w.line(`${indent}    }`);
          w.line(`${indent}}`);
          break;
        }

        case "list":
          w.line(`${indent}Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {`);
          (p.items ?? ["First item", "Second item"]).forEach((item) => {
            w.line(`${indent}    ListItem(headlineContent = { Text("${escapeKotlinString(item)}") })`);
          });
          w.line(`${indent}}`);
          break;

        case "image":
          w.line(`${indent}Surface(`);
          w.line(`${indent}    modifier = Modifier.fillMaxWidth().height(${p.h}.dp).semantics { contentDescription = "${a11y}" },`);
          w.line(`${indent}    shape = RoundedCornerShape(${radius}.dp),`);
          w.line(`${indent}    color = MaterialTheme.colorScheme.surfaceVariant`);
          w.line(`${indent}) {`);
          w.line(`${indent}    Box(contentAlignment = Alignment.Center) {`);
          w.line(`${indent}        Text("${label}", style = MaterialTheme.typography.labelMedium)`);
          w.line(`${indent}    }`);
          w.line(`${indent}}`);
          break;

        default:
          w.line(`${indent}Surface(`);
          w.line(`${indent}    modifier = Modifier.fillMaxWidth().height(${p.h}.dp),`);
          w.line(`${indent}    shape = RoundedCornerShape(${radius}.dp),`);
          w.line(`${indent}    tonalElevation = 1.dp`);
          w.line(`${indent}) {`);
          w.line(`${indent}    Box(Modifier.padding(12.dp), contentAlignment = Alignment.CenterStart) { Text("${label}") }`);
          w.line(`${indent}}`);
          break;
      }
    },
  );
}

export function generateAndroidProject(
  ir: ApplicationIR,
  opts: { includeComments?: boolean; includeTests?: boolean } = {},
): { files: GeneratedFile[]; sourceMap: GeneratedSourceLocation[] } {
  const pkg = ir.packageName;
  const pkgPath = pkg.replace(/\./g, "/");
  const baseSrc = `android/app/src/main/java/${pkgPath}`;
  const files: GeneratedFile[] = [];
  const sourceMap: GeneratedSourceLocation[] = [];

  const pushFile = (path: string, language: GeneratedFile["language"], content: string, editable = false) => {
    files.push({
      path,
      language,
      platform: "android",
      content,
      editable,
      generatedBy: "LostGitAndroidGenerator/1.0",
    });
  };

  // 1. Gradle Toolchain & Manifest Configuration (Pinned versions)
  pushFile(
    "android/settings.gradle.kts",
    "kotlin",
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${escapeKotlinString(ir.name)}"
include(":app")
`,
  );

  pushFile(
    "android/build.gradle.kts",
    "kotlin",
    `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
}
`,
  );

  pushFile(
    "android/gradle.properties",
    "plaintext",
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  );

  pushFile(
    "android/gradle/wrapper/gradle-wrapper.properties",
    "plaintext",
    `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.11.1-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  );

  pushFile(
    "android/gradle/libs.versions.toml",
    "toml",
    `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
coreKtx = "1.15.0"
activityCompose = "1.9.3"
composeBom = "2024.12.01"
navigationCompose = "2.8.5"
lifecycleViewmodel = "2.8.7"
junit = "4.13.2"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }
androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-material-icons = { group = "androidx.compose.material", name = "material-icons-extended" }
androidx-navigation-compose = { group = "androidx.navigation", name = "navigation-compose", version.ref = "navigationCompose" }
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycleViewmodel" }
junit = { group = "junit", name = "junit", version.ref = "junit" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
`,
  );

  pushFile(
    "android/app/build.gradle.kts",
    "kotlin",
    `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "${pkg}"
    compileSdk = ${ir.compileSdk}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${ir.minSdk}
        targetSdk = ${ir.targetSdk}
        versionCode = ${ir.buildNumber}
        versionName = "${escapeKotlinString(ir.versionName)}"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    testImplementation(libs.junit)
}
`,
  );

  pushFile("android/app/proguard-rules.pro", "plaintext", "# Keep generated model classes\n-keep class " + pkg + ".state.** { *; }\n");

  // 2. AndroidManifest & Resources
  pushFile(
    "android/app/src/main/AndroidManifest.xml",
    "xml",
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher"
        android:supportsRtl="true"
        android:theme="@style/Theme.LostGitApp">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:theme="@style/Theme.LostGitApp">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  );

  pushFile(
    "android/app/src/main/res/values/strings.xml",
    "xml",
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(ir.name)}</string>
</resources>
`,
  );

  pushFile(
    "android/app/src/main/res/values/colors.xml",
    "xml",
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="brand_primary">${ir.theme.primaryHex}</color>
</resources>
`,
  );

  pushFile(
    "android/app/src/main/res/values/themes.xml",
    "xml",
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.LostGitApp" parent="android:Theme.Material.NoActionBar" />
</resources>
`,
  );

  pushFile(
    "android/app/src/main/res/drawable/ic_launcher_foreground.xml",
    "xml",
    `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="${ir.theme.primaryHex}"
        android:pathData="M24,24 L84,24 L84,84 L24,84 Z" />
</vector>
`,
  );

  pushFile(
    "android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
    "xml",
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/brand_primary" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  );

  // 3. Theme Files (Color, Shape, Spacing, Type, Theme)
  pushFile(
    `${baseSrc}/ui/theme/Color.kt`,
    "kotlin",
    `package ${pkg}.ui.theme

import androidx.compose.ui.graphics.Color

val BrandPrimary = ${ktColorLiteral(ir.theme.primaryHex)}
val DarkBackground = Color(0xFF09090B)
val DarkSurface = Color(0xFF141418)
val LightBackground = Color(0xFFFAFAFC)
val LightSurface = Color(0xFFFFFFFF)
`,
  );

  pushFile(
    `${baseSrc}/ui/theme/Theme.kt`,
    "kotlin",
    `package ${pkg}.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkPalette = darkColorScheme(
    primary = BrandPrimary,
    onPrimary = Color.White,
    background = DarkBackground,
    surface = DarkSurface
)

private val LightPalette = lightColorScheme(
    primary = BrandPrimary,
    onPrimary = Color.White,
    background = LightBackground,
    surface = LightSurface
)

@Composable
fun LostGitAppTheme(
    darkTheme: Boolean = ${ir.theme.mode === "dark" ? "true" : "false"},
    content: @Composable () -> Unit
) {
    val scheme = if (darkTheme) DarkPalette else LightPalette
    MaterialTheme(colorScheme = scheme, content = content)
}
`,
  );

  // 4. Reactive State Holder (ViewModel + StateFlow)
  const fieldsDecl = ir.variables
    .map((v) => `    val ${v.symbol}: ${v.kotlinType} = ${v.defaultValueLiteralKotlin}`)
    .join(",\n");

  const intIncCases = ir.variables
    .filter((v) => v.type === "number")
    .map((v) => `                "${v.symbol}" -> current.copy(${v.symbol} = current.${v.symbol} + delta)`)
    .join("\n");

  const intDecCases = ir.variables
    .filter((v) => v.type === "number")
    .map((v) => `                "${v.symbol}" -> current.copy(${v.symbol} = maxOf(0, current.${v.symbol} - delta))`)
    .join("\n");

  pushFile(
    `${baseSrc}/state/AppState.kt`,
    "kotlin",
    `package ${pkg}.state

import androidx.lifecycle.ViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class AppUiState(
${fieldsDecl || "    val ready: Boolean = true"},
    val bannerMessage: String? = null
)

class AppStateViewModel : ViewModel() {
    private val _uiState = MutableStateFlow(AppUiState())
    val uiState: StateFlow<AppUiState> = _uiState.asStateFlow()

    fun incrementInt(symbol: String, delta: Int = 1) {
        _uiState.update { current ->
            when (symbol) {
${intIncCases || "                else -> current"}
                else -> current
            }
        }
    }

    fun decrementInt(symbol: String, delta: Int = 1) {
        _uiState.update { current ->
            when (symbol) {
${intDecCases || "                else -> current"}
                else -> current
            }
        }
    }

    fun setVar(symbol: String, value: String) {
        _uiState.update { it.copy(bannerMessage = "Updated " + symbol + " = " + value) }
    }

    fun showBanner(message: String) {
        _uiState.update { it.copy(bannerMessage = message) }
    }

    fun clearBanner() {
        _uiState.update { it.copy(bannerMessage = null) }
    }
}
`,
  );

  // 5. Navigation & Entry Point
  const routeObjects = ir.screens
    .map((s) => `    object ${s.routeSymbol} : Routes("${s.routeString}")`)
    .join("\n");

  pushFile(
    `${baseSrc}/navigation/Routes.kt`,
    "kotlin",
    `package ${pkg}.navigation

sealed class Routes(val route: String) {
${routeObjects}
}
`,
  );

  const initialScreen = ir.screens.find((s) => s.id === ir.initialScreenId) ?? ir.screens[0];
  const composableRoutes = ir.screens
    .map(
      (s) => `        composable(Routes.${s.routeSymbol}.route) {
            ${s.composableName}(navController = navController, appState = appState)
        }`,
    )
    .join("\n");

  const screenImports = ir.screens.map((s) => `import ${pkg}.ui.screens.${s.composableName}`).join("\n");

  pushFile(
    `${baseSrc}/navigation/AppNavigation.kt`,
    "kotlin",
    `package ${pkg}.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import ${pkg}.state.AppStateViewModel
${screenImports}

@Composable
fun AppNavigation(appState: AppStateViewModel = viewModel()) {
    val navController = rememberNavController()
    val uiState by appState.uiState.collectAsState()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(uiState.bannerMessage) {
        val msg = uiState.bannerMessage
        if (msg != null) {
            snackbarHostState.showSnackbar(msg)
            appState.clearBanner()
        }
    }

    Scaffold(snackbarHost = { SnackbarHost(snackbarHostState) }) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = Routes.${initialScreen?.routeSymbol ?? "Home"}.route,
            modifier = Modifier.padding(innerPadding)
        ) {
${composableRoutes}
        }
    }
}
`,
  );

  pushFile(
    `${baseSrc}/MainActivity.kt`,
    "kotlin",
    `package ${pkg}

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import ${pkg}.navigation.AppNavigation
import ${pkg}.ui.theme.LostGitAppTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            LostGitAppTheme {
                AppNavigation()
            }
        }
    }
}
`,
  );

  // 6. Individual Screen Composables with Source Maps
  for (const screen of ir.screens) {
    const filePath = `${baseSrc}/ui/screens/${screen.composableName}.kt`;
    const w = new CodeWriter();
    if (opts.includeComments !== false) {
      w.line(`// Generated deterministically by LostGit Native Studio Compiler from "${ir.name}"`);
    }
    w.line(`package ${pkg}.ui.screens`);
    w.line("");
    w.line("import androidx.compose.foundation.layout.*");
    w.line("import androidx.compose.foundation.rememberScrollState");
    w.line("import androidx.compose.foundation.shape.RoundedCornerShape");
    w.line("import androidx.compose.foundation.verticalScroll");
    w.line("import androidx.compose.material.icons.Icons");
    w.line("import androidx.compose.material.icons.filled.Circle");
    w.line("import androidx.compose.material3.*");
    w.line("import androidx.compose.runtime.*");
    w.line("import androidx.compose.runtime.saveable.rememberSaveable");
    w.line("import androidx.compose.ui.Alignment");
    w.line("import androidx.compose.ui.Modifier");
    w.line("import androidx.compose.ui.graphics.Color");
    w.line("import androidx.compose.ui.semantics.contentDescription");
    w.line("import androidx.compose.ui.semantics.semantics");
    w.line("import androidx.compose.ui.text.font.FontWeight");
    w.line("import androidx.compose.ui.text.input.PasswordVisualTransformation");
    w.line("import androidx.compose.ui.unit.dp");
    w.line("import androidx.compose.ui.unit.sp");
    w.line("import androidx.navigation.NavController");
    w.line(`import ${pkg}.navigation.Routes`);
    w.line(`import ${pkg}.state.AppStateViewModel`);
    w.line("");
    w.line("@OptIn(ExperimentalMaterial3Api::class)");
    w.line("@Composable");
    w.line(`fun ${screen.composableName}(navController: NavController, appState: AppStateViewModel) {`);
    w.line("    val uiState by appState.uiState.collectAsState()");
    w.line("    Column(");
    w.line("        modifier = Modifier");
    w.line("            .fillMaxSize()");
    w.line("            .verticalScroll(rememberScrollState())");
    w.line("            .padding(16.dp),");
    w.line("        verticalArrangement = Arrangement.spacedBy(12.dp)");
    w.line("    ) {");

    for (const cmp of screen.rootComponents) {
      emitComposeComponent(w, cmp, ir, screen, filePath, sourceMap, "        ");
    }

    w.line("    }");
    w.line("}");
    pushFile(filePath, "kotlin", w.toString());
  }

  // 7. Preserved User Custom Extension Stub
  pushFile(
    `${baseSrc}/ui/custom/CustomExtensions.kt`,
    "kotlin",
    `package ${pkg}.ui.custom

// User-owned extension zone: preserved across visual regenerations inside LostGit Studio.
object CustomExtensions {
    fun appDisplayTag(): String = "${escapeKotlinString(ir.name)}"
}
`,
    true,
  );

  // 7b. Phase 08 Native Backend & Networking Layer
  for (const backendFile of generateAndroidBackendFiles(ir.integrations, pkg, pkgPath)) {
    files.push(backendFile);
  }

  // 8. Native Kotlin Unit Test Foundation
  if (opts.includeTests !== false) {
    const firstNum = ir.variables.find((v) => v.type === "number");
    pushFile(
      `android/app/src/test/java/${pkgPath}/AppStateTest.kt`,
      "kotlin",
      `package ${pkg}

import ${pkg}.state.AppStateViewModel
import org.junit.Assert.assertEquals
import org.junit.Test

class AppStateTest {
    @Test
    fun stateMutationsUpdateFlowCorrectly() {
        val vm = AppStateViewModel()
        vm.showBanner("Added to cart")
        assertEquals("Added to cart", vm.uiState.value.bannerMessage)
${
  firstNum
    ? `        val initial = vm.uiState.value.${firstNum.symbol}
        vm.incrementInt("${firstNum.symbol}", 1)
        assertEquals(initial + 1, vm.uiState.value.${firstNum.symbol})`
    : `        assertEquals(true, vm.uiState.value.ready)`
}
    }
}
`,
    );
  }

  pushFile(
    "android/.gitignore",
    "plaintext",
    `*.iml
.gradle/
/local.properties
/.idea/
.DS_Store
/build/
/app/build/
captures/
`,
  );

  return { files, sourceMap };
}
