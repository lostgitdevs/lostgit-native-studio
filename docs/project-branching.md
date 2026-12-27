# Application Design Branching & Three-Way Merge (Phase 11)

- Design branches snapshot `baseSnapshot` and diverge independently on `headSnapshot`.
- `performThreeWayMerge(base, main, branch)` reconciles non-conflicting property edits, added screens/components, and independent Android/iOS overrides automatically while surfacing competing edits and delete-vs-modify conflicts for explicit review.
