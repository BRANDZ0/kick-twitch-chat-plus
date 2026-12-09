# Kick OAuth Worker deployment

1. In the existing Cloudflare Worker, keep KICK_CLIENT_ID as Text and KICK_CLIENT_SECRET as Secret. Never add the secret to source control.
2. Open Edit code, replace the default script with the complete contents of worker.mjs, and deploy. Do not deploy worker.test.mjs.
3. Disable invocation logs/traces for the token endpoint (or ensure sensitive payloads cannot be recorded). The code does not log credentials. Configure an AUTH_LIMIT rate-limiting binding before public release.
4. Open https://kick-twitch-chat-auth.alexgoat07.workers.dev/health to check configuration. This only checks configuration, not a real OAuth grant.
5. Keep the Kick developer redirect exactly https://anhfaolnigjnmabfkjejpeppicjpobkp.chromiumapp.org/kick.
6. Use the official extension ID for testing. The unpacked test build can use the public manifest key from the Chrome Web Store Package page; never use a private signing key. The Worker permits only the configured extension origin and fixed grant types; Origin is not authentication. Kick validates code+PKCE or refresh token.

No secrets are in this repository. No deployment is performed by the GitHub build. Run node --test cloudflare/worker.test.mjs to test mocked exchanges. Live authorization, reviewer access, privacy disclosure updates, rate limiting and licensing clearance are required before public release.
