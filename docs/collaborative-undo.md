# Selective Collaborative Undo & Redo (Phase 11)

- Implemented via `createSelectiveUndoManager(ydoc, userId)` tracking only explicit user origins (`local:${userId}`, `ai:${userId}`).
- Remote collaborator updates (`remote:sync`), initial loads (`system:init`), and cursor/awareness movements are excluded from local undo stacks so pressing Ctrl/Cmd+Z never reverts a teammate's independent edits.
