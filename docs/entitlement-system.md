# Centralized Entitlement Engine (Phase 10)

- Resolved through `getWorkspaceEntitlements(workspaceId)`, `hasFeature(workspaceId, key)`, and `checkResourceLimit(workspaceId, key, current)`.
- Controls `projects.max_active`, `storage.max_bytes`, `team.max_members`, AI credit allowances, Android/iOS source exports & cloud builds, branding controls, and Phase 11 collaboration entitlements (`collaboration.enabled`, `collaboration.max_editors`, `collaboration.version_history_days`).
- Kept strictly independent from workspace roles (`owner` != paid plan; `owner` != platform admin).
