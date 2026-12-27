# Project Comments, Mentions & Chat (Phase 11)

- `TeamCollaborationHub` (`src/features/collaboration/workspace/TeamWorkspaceServices.ts`) manages component-anchored comment threads, open/resolved workflow states, `@mentions` dispatching deduplicated user notifications, and isolated project chat messages.
- Deleting a commented component preserves thread history and marks `targetMissing = true` cleanly.
