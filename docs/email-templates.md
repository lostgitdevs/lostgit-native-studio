# LostGit Native Studio — Transactional Email Catalog

All production emails route through `RESEND_API_KEY` server/Edge handlers and preserve deduplication keys (`notificationKeys` in `CommercialSaaSEngine`):

| Template ID | Trigger | Subject / Key Fields | Implementation Reference |
| --- | --- | --- | --- |
| `auth_verify` | Signup / email change | Confirmation link (`builder.lostgit.com/auth/callback`) | Supabase Auth / `(auth)/verify-email` |
| `auth_reset` | Password recovery | Recovery redirect (`builder.lostgit.com/reset-password`) | `(auth)/forgot-password` & `/reset-password` |
| `workspace_invite` | Admin invites teammate | Workspace name, role (`owner/admin/editor/viewer`), hashed accept token | `supabase/functions/workspace-invitations` |
| `payment_succeeded` | Verified webhook settlement | Invoice number, currency (`INR`/`USD`), integer formatted total, plan period | `src/features/billing/engine/commercialEngine.ts` |
| `payment_failed` | Invoice failure / `past_due` | Grace window retry instructions & Billing Portal link | `src/features/billing/engine/commercialEngine.ts` |
| `subscription_changed` | Upgrade / downgrade / cancel | Effective date, preserved data notice, new entitlements | `src/features/billing/engine/commercialEngine.ts` |
| `refund_issued` | Authorized admin refund | Refund ID, amount reversed, invoice reference | `src/features/billing/engine/commercialEngine.ts` |
| `build_terminal` | Build succeeded / failed | Target (`android`/`ios`), build version, expiring artifact share URL or failure category | `src/features/builds/orchestrator/buildQueue.ts` |
