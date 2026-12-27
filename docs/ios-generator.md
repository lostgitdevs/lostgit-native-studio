# iOS Swift & SwiftUI Generator

Target output under `ios/`:
- **Swift Package Manager**: `ios/Package.swift` (`.iOS(.v17)`, `swift-tools-version: 5.10`)
- **Xcode Project Specification**: `ios/project.yml` (compatible with `xcodegen generate` on macOS)
- **App State & Navigation**: `@MainActor final class AppState: ObservableObject` + `NavigationStack` in `AppRouter.swift` & `AppRoute.swift`
- **Views & Overrides**: One SwiftUI `View` struct per screen reflecting resolved iOS properties without inheriting Android-only styles.

On macOS with Xcode 15+, run:
```bash
cd ios && xcodegen generate && xcodebuild test -scheme <TargetName> -destination 'platform=iOS Simulator,name=iPhone 16'
```
