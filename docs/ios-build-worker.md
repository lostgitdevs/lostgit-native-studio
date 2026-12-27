# iOS Build Worker & macOS Adapter (Phase 09)

- **macOS Adapter** (`src/features/builds/worker/iosWorkerAdapter.ts` + `infrastructure/ios-worker/build-ios.sh`): Validates SwiftUI project manifests, exports verified XcodeGen + Swift Package Manager source `.zip` bundles on any OS, and integrates with `xcodebuild` for `.app` (Simulator), `.xcarchive`, and signed `.ipa` generation exclusively on macOS runners with Xcode installed.
- **Windows Host Handling**: Real iOS compilation reports `toolchain_unavailable` (`PENDING_MACOS_RUNNER`) honestly without synthesizing fake `.ipa` or `.xcarchive` packages.
