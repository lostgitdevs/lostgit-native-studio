# Project Collaboration Permissions & Seat Enforcement (Phase 11)

- Matrix defined in `src/features/collaboration/permissions/CollaborationPermissions.ts` (`owner`, `admin`, `editor`, `commenter`, `viewer`, `guest`).
- Integrates Phase 10 subscription seat checks (`checkCollaborationSeatEntitlement`) without auto-charging workspace seat add-ons.
- Live role downgrades (`setMemberRole`) and member removals immediately revoke active write sessions and release held locks.
