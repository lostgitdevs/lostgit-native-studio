import { createServer } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";

const PORT = Number(process.env.COLLAB_WS_PORT ?? 4100);
const MSG_SYNC = 0;
const MSG_AWARENESS = 1;

interface ServerRoom {
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  clients: Set<WebSocket>;
}

const rooms = new Map<string, ServerRoom>();

function getOrCreateRoom(roomKey: string): ServerRoom {
  const existing = rooms.get(roomKey);
  if (existing) return existing;
  const doc = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(doc);
  const room: ServerRoom = { doc, awareness, clients: new Set() };

  doc.on("update", (update: Uint8Array, origin: unknown) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    const payload = encoding.toUint8Array(encoder);
    for (const client of room.clients) {
      if (client !== origin && client.readyState === 1) {
        client.send(payload);
      }
    }
  });

  awareness.on("update", ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
    const changed = added.concat(updated, removed);
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_AWARENESS);
    encoding.writeVarUint8Array(encoder, awarenessProtocol.encodeAwarenessUpdate(awareness, changed));
    const payload = encoding.toUint8Array(encoder);
    for (const client of room.clients) {
      if (client !== origin && client.readyState === 1) {
        client.send(payload);
      }
    }
  });

  rooms.set(roomKey, room);
  return room;
}

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true, service: "lostgit-collaboration-ws", activeRooms: rooms.size }));
});

const wss = new WebSocketServer({ server: httpServer, maxPayload: 512 * 1024 });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const roomKey = url.searchParams.get("room") ?? "";
  const sessionToken = req.headers["x-collab-token"] ?? url.searchParams.get("token");

  if (!roomKey || !sessionToken) {
    ws.close(4001, "Authenticated room and short-lived token required.");
    return;
  }

  const room = getOrCreateRoom(roomKey);
  room.clients.add(ws);

  const syncEncoder = encoding.createEncoder();
  encoding.writeVarUint(syncEncoder, MSG_SYNC);
  syncProtocol.writeSyncStep1(syncEncoder, room.doc);
  ws.send(encoding.toUint8Array(syncEncoder));

  ws.on("message", (data: Buffer) => {
    const bytes = new Uint8Array(data);
    const decoder = decoding.createDecoder(bytes);
    const msgType = decoding.readVarUint(decoder);

    if (msgType === MSG_SYNC) {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.readSyncMessage(decoder, encoder, room.doc, ws);
      if (encoding.length(encoder) > 1) {
        ws.send(encoding.toUint8Array(encoder));
      }
    } else if (msgType === MSG_AWARENESS) {
      awarenessProtocol.applyAwarenessUpdate(room.awareness, decoding.readVarUint8Array(decoder), ws);
    }
  });

  ws.on("close", () => {
    room.clients.delete(ws);
    if (room.clients.size === 0) {
      // Keep Y.Doc snapshot in production PostgreSQL before cleanup
    }
  });
});

if (process.env.START_COLLAB_SERVER === "true") {
  if (process.env.NODE_ENV === "production") throw new Error("Local collaboration simulator cannot run in production.");
  httpServer.listen(PORT, "127.0.0.1", () => {
    console.log(`[lostgit-collab] Local simulator listening on 127.0.0.1:${PORT}`);
  });
}

export { httpServer, wss };
