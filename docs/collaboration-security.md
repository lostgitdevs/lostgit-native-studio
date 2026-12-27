# Collaboration Security & Privacy (Phase 11)

- Short-lived collaboration tokens, server room authorization, read-only role enforcement, and RLS across all 17 collaboration tables (`20261226000023_collaboration_system.sql`).
- Private backend secrets, payment secrets, customer end-user auth tokens, and personal AI chats are excluded from shared CRDT maps and awareness state.
