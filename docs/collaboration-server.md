# Collaboration WebSocket Server (Phase 11)

- Standalone server entrypoint: `services/collaboration-server/server.ts` (uses `ws`, `y-protocols`, `lib0`).
- Local launch command:
```bash
START_COLLAB_SERVER=true COLLAB_WS_PORT=4100 npx tsx services/collaboration-server/server.ts
```
- Enforces short-lived session authentication on handshake, 512 KB WebSocket payload caps, live room role revalidation, durable update sequences, snapshot compaction (`compactRoomSnapshot`), and multi-instance pub/sub coordination prerequisites for Phase 12.
