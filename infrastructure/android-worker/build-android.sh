#!/usr/bin/env bash
set -euo pipefail

# Approved Android build recipe executed inside an isolated non-privileged workspace.
# Expects ./android containing Phase 07/08 generated Gradle Kotlin/Compose project.
TARGET_MODE="${1:-debug}"       # debug | release
ARTIFACT_TYPE="${2:-apk}"      # apk | aab

cd /workspace/android

if [[ "$ARTIFACT_TYPE" == "aab" ]]; then
  echo "[android-worker] Running Gradle :app:bundleRelease..."
  gradle :app:bundleRelease --no-daemon --console=plain
  OUTPUT_FILE="app/build/outputs/bundle/release/app-release.aab"
elif [[ "$TARGET_MODE" == "release" ]]; then
  echo "[android-worker] Running Gradle :app:assembleRelease..."
  gradle :app:assembleRelease --no-daemon --console=plain
  OUTPUT_FILE="app/build/outputs/apk/release/app-release.apk"
else
  echo "[android-worker] Running Gradle :app:assembleDebug..."
  gradle :app:assembleDebug --no-daemon --console=plain
  OUTPUT_FILE="app/build/outputs/apk/debug/app-debug.apk"
fi

if [[ ! -s "$OUTPUT_FILE" ]]; then
  echo "[android-worker] ERROR: Missing expected output artifact: $OUTPUT_FILE" >&2
  exit 1
fi

echo "[android-worker] Artifact built cleanly: $OUTPUT_FILE ($(stat -c%s "$OUTPUT_FILE") bytes)"
