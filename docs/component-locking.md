# Component Locking System (Phase 11)

- `acquireComponentLock` & `releaseComponentLock` in `CollaborationRoomManager` support `soft` presence indicators and server-enforced `hard` edit locks with automatic TTL expiration (`expiresAt`).
- Prevents conflicting simultaneous mutations on locked components while avoiding permanent lockouts on browser crash or disconnect.
