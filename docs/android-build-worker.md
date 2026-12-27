# Android Build Worker & Toolchain Requirements (Phase 09)

- **Pinned Toolchain** (`infrastructure/android-worker/Dockerfile`): `eclipse-temurin:17-jdk-jammy`, Gradle `8.11.1`, Android SDK Command-Line Tools, `platforms;android-35`, and `build-tools;35.0.0`, running under non-privileged user `builder`.
- **Binary Verification** (`verifyAndroidBinaryFile` in `androidWorker.ts`): Checks ZIP magic header bytes and validates `AndroidManifest.xml` (`.apk`) or `BundleConfig.pb` (`.aab`) presence before allowing completion.
- **Host Status on Windows**: Local probe (`scripts/verify-toolchains.mjs`) verifies Java JDK presence; real `.apk`/`.aab` binary compilation requires installing Android SDK + Gradle/Docker locally or connecting an isolated Linux worker. Verified native Gradle source `.zip` exports succeed locally cross-platform.
