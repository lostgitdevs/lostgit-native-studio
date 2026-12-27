# Project Sharing & Guest Access (Phase 11)

- `createProjectShareLink` & `verifyProjectShareToken` mint time-limited guest/reviewer/commenter tokens storing only `sha256Hex` digests (`project_share_links` table in migration `023_collaboration_system.sql`).
- Revocation immediately invalidates future token exchanges without exposing workspace billing, unrelated projects, or private credentials.
