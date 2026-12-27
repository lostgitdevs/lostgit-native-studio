# LostGit Native Studio — Cloud Deployment Plan (`builder.lostgit.com`)

## Target Topology
1. **Frontend & Next.js API Routes (`builder.lostgit.com`)**: Cloudflare Workers (`@opennextjs/cloudflare`) or managed Node runtime behind Cloudflare WAF, TLS Full (Strict), HSTS, and security headers configured in `next.config.ts`.
2. **Database, Auth, Storage & Edge Functions**: Dedicated production Supabase PostgreSQL project with ordered migrations `supabase/migrations/20261226000001` through `20261226000023`.
3. **Stateful Multiplayer Service (`collab.lostgit.com`)**: Long-lived Node WebSocket cluster running `services/collaboration-server/server.ts` behind TLS termination with Redis pub/sub adapter for multi-instance fan-out.
4. **Native Build Workers**:
   - **Android Linux Workers**: Isolated Docker containers built from `infrastructure/android-worker/Dockerfile` with JDK 17, Android SDK, and Gradle `8.11.1`, polling `app.claim_next_build_job` via `SKIP LOCKED`.
   - **iOS macOS Workers**: Isolated macOS Xcode 16 runners executing `infrastructure/ios-worker/build-ios.sh` inside clean ephemeral workspaces.

## Ordered Rollout Steps
1. Verify CI green (`pnpm typecheck && pnpm lint && pnpm test && NODE_ENV=production pnpm build`).
2. Take an on-demand Supabase database snapshot before schema changes.
3. Apply `supabase db push` in order `001..023`; execute `supabase/tests/rls_and_sync_test.sql` on staging first.
4. Deploy Edge Functions (`workspace-invitations`, `account-deletion`, `asset-cleanup`, `ai-generate`, `integration-broker`, `build-request`, `build-status`, `billing-webhook-razorpay`, `billing-webhook-stripe`, `collaboration-session`) and bind production secrets.
5. Deploy Web app + WebSocket service; run `GET /api/health` smoke check and verify `checks.supabaseConfigured === true`.
6. Keep `BILLING_MODE=test` and `LIVE_PAYMENTS_ENABLED=false` during Private Beta; enable live charges only after legal counsel sign-off (`COMMERCIAL_LEGAL_APPROVED=true`), verified Razorpay/Stripe live webhooks, and ₹1 / \$1 live checkout drill.
