# Collaboration Architecture (Phase 11)

- **CRDT Document Engine** (`src/features/collaboration/core/CollaborativeDocument.ts`): Fine-grained Yjs `Y.Doc` separating `meta`, `screenOrder`, `screens`, `components`, `variables`, and `workflows`, plus deterministic structural invariant repair (`validateCollaborativeInvariants`).
- **Authenticated Collaboration Server**: `CollaborationRoomManager` (`src/features/collaboration/sync/CollaborationRoomServer.ts`) + standalone `ws` daemon (`services/collaboration-server/server.ts`) using `y-protocols/sync` & `y-protocols/awareness`.
- **Workspace UI**: [CollaborationPanel.tsx](file:///c:/Users/HP%20OC/Desktop/lostgit-native-studio/src/components/collaboration/CollaborationPanel.tsx) integrated into [studio-shell.tsx](file:///c:/Users/HP%20OC/Desktop/lostgit-native-studio/src/components/studio/studio-shell.tsx) and `/api/collaboration`.
