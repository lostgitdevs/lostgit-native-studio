# Phase 08 Handoff Contract (Visual Backend Integration Engine)

Phase 08 connects visual Supabase/Firebase/REST/GraphQL nodes and backend bindings to both the browser runtime and the Phase 07 compiler:
- **Typed Extension Boundaries**: `IRBuilder` currently preserves `DataBinding` and flags backend-dependent components (`payment`, `map`, `webview`, `workflow` actions) via `REQUIRES_BACKEND_INTEGRATION` diagnostics without embedding fake credentials or temporary signed URLs.
- **Native Code Insertion Points**:
  - Android: Add repository/network clients under `${pkg}.data` and inject into `AppStateViewModel` inside `AppState.kt`.
  - iOS: Add `URLSession` / Supabase Swift SDK actors under `Services/` and inject into `@MainActor AppState`.
- **Custom Code Zones**: `CustomExtensions.kt` and `CustomExtensions.swift` remain untouched across visual regenerations.
