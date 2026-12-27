# Build Security & Worker Isolation (Phase 09)

- **Snapshot Scrubbing**: `createImmutableBuildSnapshot` strips exposed client keys and sensitive headers before freezing inputs (`sha256` verified).
- **Workspace Isolation**: Workers materialize generated projects inside ephemeral OS temporary directories with path-traversal resolution checks (`targetPath.startsWith(rootResolved)`) and destroy temporary workspaces in `finally` blocks.
- **Multi-Tenant Production Requirement**: Untrusted user builds require microVM/VM isolation beyond standard containers; host Docker sockets, Supabase admin keys, and signing keys are never mounted into build containers.
- **Log & AI Sanitization**: Logs (`appendLog`) and AI Error Assistant payloads (`buildSanitizedAIErrorExplanation`) pass through `redactStringSecrets` before persistence or display.
