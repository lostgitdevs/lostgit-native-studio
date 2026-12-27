# LostGit Native Studio — Phase 12 Comprehensive Test Plan

## Testing Pyramid & Layers
1. **Static Verification (`pnpm typecheck`, `pnpm lint`, SQL ordering, Next build)**:
   - Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), zero ESLint errors, zero Turbopack build warnings, and 23 ordered SQL migrations (`001..023`).
2. **Unit & Integration Suites (`pnpm test` — Vitest + JSDOM + V8 Coverage)**:
   - Phases 04–11 feature test suites (`phase04`..`phase11`) + Phase 12 Acceptance Suite (`src/test/phase12-acceptance.test.ts`).
   - Covers:
     - **Journey 01 & 02**: Public marketing navigation, SEO (`sitemap`, `robots`), Legal drafts (`/privacy`, `/terms`, `/refund-policy`), `/api/contact` validation, and `/api/health` readiness.
     - **Journey 03 & 04**: Visual editor component mutations, platform-specific Android Material 3 vs iOS HIG overrides, Immer undo/redo, prototype execution, AI `test-fixture` proposals & security redaction.
     - **Journey 05 & 06**: Native Kotlin/Jetpack Compose & SwiftUI source generation, ProjectPackager ZIP bundles, visual backend schema + broker SSRF guard + native repository codegen.
     - **Journey 07 & 08**: Cloud build readiness validation, immutable secret-scrubbing snapshot, Android source-ZIP build orchestration, share-link minting & download authorization (`/api/builds/[buildId]/download`), cross-workspace denial, and expired/simulated artifact rejection.
     - **Journey 09 & 10**: Test-mode Razorpay/Stripe checkout, HMAC webhook verification & deduplication, atomic credit reserve/settle/release, subscription upgrade/downgrade/cancel, coupon & refund audit logging, and `/api/admin/billing` unauthorized role rejection.
     - **Journey 11 & 12**: Yjs CRDT two-client convergence, hard component locks, 3-way branch merge, environment safety (`BILLING_MODE=live` rejection without credentials + legal flag), HTTP security headers (`next.config.ts`), and log secret redaction (`logStructuredEvent`).
3. **Production Server & Live Browser Verification**:
   - Production `next build` + `next start` smoke checks across key public, auth, billing, build, and studio routes via local Chromium / browser subagent where available.
4. **Honest Blocked Scope**:
   - Live `.apk`/`.aab` (Gradle/Android SDK missing on Windows host), `.ipa` (macOS/Xcode missing), Docker PostgreSQL RLS (`npx supabase start` requires Docker), and live merchant payment settlement (`BILLING_MODE=test`).
