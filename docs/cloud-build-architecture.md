# Cloud Build Architecture (Phase 09)

## Control Plane vs Build Execution Isolation
- **Control Plane**: Next.js Build API ([/api/builds](file:///c:/Users/HP%20OC/Desktop/lostgit-native-studio/src/app/api/builds/route.ts), [/api/builds/[buildId]](file:///c:/Users/HP%20OC/Desktop/lostgit-native-studio/src/app/api/builds/%5BbuildId%5D/route.ts)), PostgreSQL durable queue ([20261226000021_cloud_build_system.sql](file:///c:/Users/HP%20OC/Desktop/lostgit-native-studio/supabase/migrations/20261226000021_cloud_build_system.sql)), immutable snapshot builder, and pre-compilation readiness validator.
- **Execution Plane**: Isolated Android worker runtime (`androidWorker.ts` + `infrastructure/android-worker/Dockerfile`) and macOS Xcode worker adapter (`iosWorkerAdapter.ts` + `infrastructure/ios-worker/build-ios.sh`).
- **No Fake Artifacts**: Binary `.apk`, `.aab`, `.xcarchive`, and `.ipa` files are only marked `succeeded` when verified output bytes exist from an actual toolchain run.
