# Build Cancellation, Retries & Orphaned Job Recovery (Phase 09)

- Queued jobs transition immediately to `cancelled`; running jobs transition to `cancellation_requested`, abort compilation cleanly, destroy temporary directories, and refuse late artifact uploads.
- `recoverExpiredAttempts` detects lost worker leases whose `leaseExpiresAt` passed and re-queues eligible builds up to `maxAttempts = 3`.
- Permanent failures (`compiler_error`, `signing_error`, `configuration_error`, `toolchain_unavailable`) are never retried automatically.
