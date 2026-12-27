# Local-First Cloud Synchronization Engine

## Dual-Layer Persistence
- **Local Layer (`src/lib/storage/db.ts`)**: Dexie v2 IndexedDB stores `autosaves`, `assets`, `syncMeta`, and `syncQueue`. Edits immediately persist locally without blocking pointer interactions.
- **Cloud Layer (`src/features/projects/repositories/ProjectRepository.ts`)**: `CloudProjectRepository` commits application JSONB through `public.save_project_document(project_id, expected_revision, operation_id, document, schema_version, digest)`.

## Revision & Conflict Lifecycle
1. `ProjectSyncEngine` issues a deterministic per-project edit sequence (`recordLocalEdit`) and queues an operation ID in `syncQueue`.
2. Flushes (`flushCloudSave`) serialize per project to prevent out-of-order writes and check `activeAccountId` against queued account IDs so switching accounts never leaks writes across users.
3. Transient network errors trigger bounded exponential backoff + jitter (`computeBackoffMs`). Permanent errors (`REVISION_CONFLICT`, `PROJECT_ACCESS_DENIED`, `DOCUMENT_INVALID`, `SCHEMA_UNSUPPORTED`) halt automatic retries cleanly.
4. When `expected_revision` lags behind the database revision, `save_project_document` returns `REVISION_CONFLICT` with the server revision. `studio-shell.tsx` opens a Conflict Resolution dialog powered by `ConflictResolver.ts` allowing the user to review schema diffs, export recovery JSON, save local changes as a separate project, or restore the baseline.

## Local-to-Cloud Project Migration
Existing Phase 04 IndexedDB projects lacking a `remoteProjectId` are detected via `listMigratableLocalProjects()` and uploaded non-destructively via `migrateLocalProjectsToCloud()`.
