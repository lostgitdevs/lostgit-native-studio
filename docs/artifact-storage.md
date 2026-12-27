# Artifact Storage & Authorized QR Downloads (Phase 09)

- Logical private buckets configured in SQL migration `021`: `build-inputs`, `build-artifacts`, `build-logs`.
- Storage object key pattern: `{workspaceId}/{projectId}/{buildId}/{attemptId}/{filename}` (`buildStorageObjectPath`).
- `authorizeWorkspaceArtifactAccess` blocks cross-workspace reads, expired retention downloads, and viewer downloads of release-signed packages.
- QR downloads (`createArtifactShareLink`) return single-display high-entropy tokens, store only `sha256Hex` digests in `artifact_share_links`, and enforce expiry, revocation, and download caps.
