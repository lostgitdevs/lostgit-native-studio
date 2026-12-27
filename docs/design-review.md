# Collaborative Design Review & Approvals (Phase 11)

- Reviews target a specific immutable document `revision` (`createReviewRequest`, `submitReviewDecision`).
- Submitting a decision against an outdated revision automatically marks the review `superseded` so stale approvals never rubber-stamp unreviewed modifications or release builds.
