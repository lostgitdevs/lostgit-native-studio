# Apple Signing & Provisioning (Phase 09)

- Release `.xcarchive` and `.ipa` exports require a 10-character Apple Team ID, active Apple Distribution certificate reference, matching bundle identifier, and compatible provisioning profile in `signing_profiles`.
- Private `.p12` certificates and Apple account secrets are never persisted inside `AppSchema`, frontend browser storage, or exported code; macOS runners use isolated ephemeral per-job keychains cleaned up immediately after build exit.
