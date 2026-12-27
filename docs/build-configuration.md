# Build Configuration & Readiness Rules (Phase 09)

- Validates semantic versions (`MAJOR.MINOR.PATCH`), positive build numbers, Android reverse-domain package IDs, iOS bundle IDs, integration security warnings, and Phase 07 compiler readiness via `validateBuildReadiness()`.
- Google Play bundles (`aab`) and signed iOS packages (`ipa`) enforce `mode: "release"` and require an active non-expired `SigningProfileRecord`.
