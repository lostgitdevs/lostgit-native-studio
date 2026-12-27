# Phase 13 · Cloudflare Workers

GitHub Actions builds the Next.js web app with OpenNext. Wrangler serves the Worker and static assets together. No Docker, R2, Pages build or separate Cloudflare Git integration is required. The native Android worker is outside this release.

## Verify locally

Use Linux or WSL with Node 24 and pnpm 11.25.0. Start from a clean checkout. Keep local secrets out of the build.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm lint
pnpm test
pnpm cf:build
pnpm cf:check
pnpm cf:smoke
pnpm cf:preview
```

The dry run reports compressed size and bindings. Smoke tests start a local Worker and check HTML, JavaScript, liveness and restricted methods. Preview keeps the Worker running for interactive checks. Rebuild after changing public variables.

## Enable delivery

1. In GitHub Settings → Secrets and variables → Actions, add repository secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Use a Workers deployment token scoped to the intended account with Workers Scripts edit access. Keep credentials out of public variables, commits and PR logs.
2. Set repository variable `NEXT_PUBLIC_APP_URL` to the actual HTTPS origin. The default is `https://builder.lostgit.com`. Set both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Supabase, or omit both for offline mode. Never supply a service-role key. Configure auth redirect URLs for the same origin and validate migrations and access policies in staging before connecting real users.
3. Confirm the Worker name `lostgit-native-studio` is available or belongs to this app. If renaming, update both the name and self-reference in wrangler.jsonc. Protect main and require the quality-and-build check. Merge after review.
4. Set repository variable `CLOUDFLARE_DEPLOY_ENABLED` to `true`. Run LostGit Native Studio CI manually on main for the first release. Later pushes to main deploy after checks pass. PRs only verify. Avoid duplicate automatic builds in Cloudflare.
5. In Workers & Pages, open the Worker and add the desired custom domain under Settings → Domains & Routes. Check existing DNS records before attaching it. Verify the homepage, editor and /api/health on the live origin. No domain or DNS changes are made by the workflow.
6. To stop future releases, set the enable flag to `false`. Roll back to the last working Worker version under Deployments if needed, then revert the failing commit before enabling delivery again.

## Release boundaries

The Worker health endpoint reports liveness only. Native builds and downloads, billing and webhooks, admin billing, collaboration, contact delivery and the integration broker return HTTP 503 on Workers. These handlers require durable storage, verified authorization, actual delivery or external execution before public use. The standalone development WebSocket simulator binds to loopback and refuses production startup.

Paid AI and live payments stay disabled. AI simulations do not prove a live provider works. Migration checks validate filenames and unique versions only. They do not execute SQL. No external provider, native signing service or live database is provisioned by CI.
