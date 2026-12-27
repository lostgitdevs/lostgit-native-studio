# Android Kotlin & Jetpack Compose Generator

Pinned toolchain versions emitted in `android/gradle/libs.versions.toml` and `android/gradle/wrapper/gradle-wrapper.properties`:
- **Gradle**: `8.11.1`
- **Android Gradle Plugin**: `8.7.3`
- **Kotlin / Compose Compiler Plugin**: `2.0.21`
- **Compose BOM**: `2024.12.01`
- **Navigation Compose**: `2.8.5`
- **Lifecycle ViewModel Compose**: `2.8.7`
- **compileSdk / targetSdk / minSdk**: `35` / `35` / `26`

Open `android/` directly in Android Studio (or generate wrapper JAR via `gradle wrapper`) and run `./gradlew :app:testDebugUnitTest` and `./gradlew :app:assembleDebug`.
