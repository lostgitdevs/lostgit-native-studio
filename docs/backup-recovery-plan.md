# LostGit Native Studio — Backup & Disaster Recovery Plan

## Data Tiers & Backup Policy
1. **Primary Database (Supabase PostgreSQL)**:
   - Daily automated snapshots + continuous Point-in-Time Recovery (PITR) for workspaces, projects, JSONB editor documents, cloud versions, credit ledger entries, invoices, and collaboration history.
   - RPO target: <= 15 minutes (with PITR enabled). RTO target: <= 60 minutes.
2. **Private Object Storage Buckets**:
   - `user-avatars`, `workspace-assets`, `project-assets`, `project-thumbnails`, `project-exports`, `ai-attachments`, `build-inputs`, `build-artifacts`, `build-logs`.
   - Object versioning enabled for source snapshots and exports; artifact retention obeys workspace plan (`3..90` days).
3. **Client Offline Crash Protection**:
   - Dexie (`src/lib/storage/db.ts`) and account/epoch-isolated `y-indexeddb` preserve unsynced local edits across browser reloads and switch conflicts cleanly to explicit diff/restore UI.

## Quarterly Restore Verification Checklist
1. Restore latest PITR backup into an isolated scratch Supabase instance.
2. Verify row counts and integrity across `projects`, `project_versions`, `workspace_credit_wallets`, `billing_invoices`, and `build_jobs`.
3. Validate exported `.lostgit.json` snapshot restores cleanly into Studio Visual Editor & Kotlin/Swift codegen without schema errors.
