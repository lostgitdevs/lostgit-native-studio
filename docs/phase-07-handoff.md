# Phase 07 Handoff Contract (Native Kotlin & Swift Code Generation)

Phase 06 preserves clean semantic application documents ready for Phase 07 native code synthesis:
- Every AI-generated screen, component, theme token, variable, action (`navigate`, `setVariable`, `goBack`, `toast`), and `android` / `ios` platform override lives strictly inside the validated `AppSchema` JSONB structure (`schemaVersion: 1`) without injecting raw React JSX or executable JavaScript.
- Existing [src/features/codegen/index.ts](file:///c:/Users/HP%20OC/Desktop/lostgit-native-studio/src/features/codegen/index.ts) already maps `AppSchema` + `resolveProps()` overrides to Jetpack Compose (`HomeScreen.kt`) and SwiftUI (`HomeView.swift`) starter files — Phase 07 can expand full-app multi-screen generators, Gradle/Xcode manifests, variable state stores, and asset bundling directly from these structures.
