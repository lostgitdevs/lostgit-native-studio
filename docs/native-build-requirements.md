# Native Build Requirements & Verification Matrix

- **Browser / Web Host Verification**: Deterministic source emission, Zod validation, escaping, platform override isolation, source mapping, and ZIP archive structure are verified in TypeScript/Vitest.
- **Android Local Build**: Requires JDK 17+, Android SDK (`compileSdk 35`), and Android Studio or Gradle `8.11.1`. Windows host currently has Java `25.0.2` & `ANDROID_HOME=C:\Android\SDK`, while `gradle` CLI was not on PATH.
- **iOS Local Build**: Requires macOS, Xcode 15+, and iOS Simulator SDK (`xcodebuild` is unavailable on Windows).
- **Cloud Compilation**: Managed headless Android & macOS build runners with APK/AAB/IPA signing belong to **Phase 09**.
