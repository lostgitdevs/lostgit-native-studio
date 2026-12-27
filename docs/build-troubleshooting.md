# Cloud Build Troubleshooting & Local Toolchain Probe (Phase 09)

Run the repository toolchain check on Windows/Linux/macOS:
```bash
node scripts/verify-toolchains.mjs
```

- **Missing Android SDK / Gradle on Windows**: Verified Gradle Kotlin source `.zip` exports succeed locally. To produce binary `.apk`/`.aab` files locally, install Gradle `8.11.1+` and Android SDK (`platforms;android-35`, `build-tools;35.0.0`) at `%ANDROID_HOME%` or run the worker container (`infrastructure/android-worker/Dockerfile`).
- **iOS `.ipa` / Simulator on Windows**: `xcodebuild` requires macOS hardware/runners; Windows hosts export validated XcodeGen `.zip` archives cleanly and report `toolchain_unavailable` for binary compilation.
