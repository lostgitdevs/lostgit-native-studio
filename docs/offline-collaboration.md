# Offline Collaboration & Epoch Restoration Safety (Phase 11)

- `attachOfflineCollabPersistence` isolates `y-indexeddb` storage by `(accountId, workspaceId, projectId, branchId, documentEpoch)` via `buildCollabIndexedDbName`.
- `canReplayOfflineQueueOnReconnect` prevents cross-account cache replay, enforces revoked edit permissions on reconnect, and requires recovery review when the server `documentEpoch` was bumped by a full restoration.
