# Supabase Setup Guide — LostGit Native Studio

## Environment Variables
Create `.env.local` from `.env.example`:
- `NEXT_PUBLIC_APP_NAME="LostGit Native Studio"`
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- `NEXT_PUBLIC_SUPABASE_URL=<your-project-or-local-url>`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<browser-safe-publishable-or-anon-key>`
- `NEXT_PUBLIC_ENABLE_CLOUD_SYNC=true`
- `NEXT_PUBLIC_ENABLE_OFFLINE_MODE=true`

Server-only Edge Function secrets (configured via `supabase secrets set`, **never** prefixed with `NEXT_PUBLIC_`):
- `SUPABASE_SECRET_KEY` (only if invoking custom admin jobs)
- `RESEND_API_KEY` (for automatic workspace invitation emails in `supabase/functions/workspace-invitations`)

## Local Supabase Development Commands (Requires Docker)
1. Start local Supabase containers: `npx supabase start`
2. Apply ordered migrations & seed data: `npx supabase db reset`
3. Run PostgreSQL / pgTAP authorization tests: `npx supabase test db`
4. Regenerate TypeScript database types after schema changes:
   `npx supabase gen types typescript --local > src/lib/supabase/database.types.ts`

## Auth Providers & Callbacks
Configure redirect URLs in Supabase Dashboard -> Authentication -> URL Configuration:
- Development callback: `http://localhost:3000/auth/callback`
- Production callback: `https://builder.lostgit.com/auth/callback`
- Providers: Email/Password + Google OAuth + GitHub OAuth (enable providers & paste OAuth client IDs/secrets inside Supabase Auth settings).
