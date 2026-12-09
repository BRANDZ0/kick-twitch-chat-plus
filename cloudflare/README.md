# Deploy the existing Kick OAuth Worker from GitHub

In Cloudflare, open the existing `kick-twitch-chat-auth` Worker, Settings > Builds > Connect. Authorize the GitHub app for BRANDZ0/kick-twitch-chat-plus only. Select production branch `main`, root directory `cloudflare`, build command `node --test worker.test.mjs`, deploy command `npx --yes wrangler@4 deploy --keep-vars`. Disable non-production branch builds. Set watch paths to `cloudflare/**` if offered. The Wrangler config targets the existing Worker, preserves dashboard variables, disables observability and preview URLs, and adds a rate limiter (20 exchanges per minute per IP per location). Do not copy secrets into GitHub or build variables. Keep the existing runtime KICK_CLIENT_ID and KICK_CLIENT_SECRET bindings. Verify `/health` after deployment, then test OAuth using the official extension ID. A successful health check does not prove live OAuth works.

# Kick OAuth Worker deployment

1. In the existing Cloudflare Worker, keep KICK_CLIENT_ID as Text and KICK_CLIENT_SECRET as Secret. Never add the secret to source control.
2. Open Edit code, replace the default script with the complete contents of worker.mjs, and deploy. Do not deploy worker.test.mjs.
3. Disable invocation logs/traces for the token endpoint (or ensure sensitive payloads cannot be recorded). The code does not log credentials. Configure an AUTH_LIMIT rate-limiting binding before public release.
4. Open https://kick-twitch-chat-auth.chatplus-connect.workers.dev/health to check configuration. This only checks configuration, not a real OAuth grant.
5. Keep the Kick developer redirect exactly https://anhfaolnigjnmabfkjejpeppicjpobkp.chromiumapp.org/kick.
6. Use the official extension ID for testing. The unpacked test build can use the public manifest key from the Chrome Web Store Package page; never use a private signing key. The Worker permits only the configured extension origin and fixed grant types; Origin is not authentication. Kick validates code+PKCE or refresh token.

No secrets are in this repository. No deployment is performed by the GitHub build. Run node --test cloudflare/worker.test.mjs to test mocked exchanges. Live authorization, reviewer access, privacy disclosure updates, rate limiting and licensing clearance are required before public release.
