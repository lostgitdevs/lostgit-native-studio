# Integration Security & Secret Handling (Phase 08)

## Credential Separation Boundary
- `AppSchema` and native source exports only store **public/publishable client identifiers** (`publishableKey`, `firebaseApiKey`) and opaque `credentialReference` strings.
- Confidential keys (`service_role`, `sb_secret_`, Stripe secret keys, private keys) are rejected from client diagnostics via `containsConfidentialSecret` (`src/features/integrations/security/redaction.ts`).
- `integration_secret_references` in SQL (`supabase/migrations/20261226000020_integrations_system.sql`) restricts row access exclusively to `service_role`.

## Trusted Server API Broker & SSRF Defense
- Requests requiring `authMode: "server_broker"` route through `src/app/api/integrations/broker/route.ts` (and `supabase/functions/integration-broker/index.ts` in edge deployments).
- `validateExternalEndpointUrl` rejects cloud metadata IPs (`169.254.169.254`, `metadata.google.internal`), loopback (`localhost`, `127.0.0.1`, `::1`), private RFC1918 ranges, and non-HTTPS remote URLs.
- `sanitizeHeadersForLog` masks `Authorization`, `apikey`, `Cookie`, and matched bearer/secret tokens before returning metadata or writing logs.
