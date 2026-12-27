# Android Signing Architecture (Phase 09)

- `src/features/builds/signing/signingService.ts` enforces strict separation between development debug builds (`apk` debug mode), release APKs (`assembleRelease`), and Google Play App Bundles (`bundleRelease`).
- `signing_profiles` stores ONLY opaque KMS/Vault references (`credential_reference`), key alias metadata, and certificate fingerprints — plaintext keystore passwords and raw private keys are rejected by `validateSigningProfileMetadata`.
- Update continuity requires retaining the same upload signing certificate across Play releases.
