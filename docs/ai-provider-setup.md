# AI Provider & Gateway Configuration

## Server-Side Environment Variables
Add only to trusted server environment (`.env.local` on server / Supabase Edge Function secrets). **Never** expose via `NEXT_PUBLIC_*` or `VITE_*`:
- `OPENAI_API_KEY` (models: `gpt-4.1`, `gpt-4.1-mini`)
- `ANTHROPIC_API_KEY` (models: `claude-sonnet-4-5`, `claude-opus-4-1`)
- `GEMINI_API_KEY` (models: `gemini-2.5-pro`, `gemini-2.5-flash`)
- `AI_PAID_REQUESTS_ENABLED=false` (set `true` explicitly to enable external paid provider calls)
- `AI_MONTHLY_BUDGET_USD=25`
- `AI_MAX_OUTPUT_TOKENS=8192`
- `AI_MAX_CONCURRENT_GENERATIONS=2`

## Test Fixture Mode
When `AI_PAID_REQUESTS_ENABLED` is `false` or provider keys are unset, requests explicitly route to `test-fixture` (`lostgit-fixture-v1`) and display `Test Provider` badges so users never mistake simulated generation for paid live provider responses.
