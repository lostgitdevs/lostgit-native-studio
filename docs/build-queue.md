# Durable Build Queue & State Machine (Phase 09)

- **State Machine** (`src/features/builds/services/stateMachine.ts`): Enforces legal transitions across `draft -> validating -> queued -> assigned -> preparing -> compiling -> testing -> signing -> packaging -> verifying -> uploading -> succeeded` and rejects completion if worker lease expires or cancellation was requested.
- **PostgreSQL Claiming**: `app.claim_next_build_job` uses `FOR UPDATE SKIP LOCKED` to guarantee single-worker assignment under concurrency.
- **In-Process Orchestrator** (`src/features/builds/orchestrator/buildQueue.ts`): Implements idempotent `operationId` deduplication, per-workspace concurrency limits, bounded retries (`maxAttempts = 3` for transient errors only), and orphaned lease recovery (`recoverExpiredAttempts`).
