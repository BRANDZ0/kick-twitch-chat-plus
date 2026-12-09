# Privacy policy — Kick + Twitch Chat Plus

Publisher: BRANDZ0. Updated December 9, 2026.

The extension combines live Kick and Twitch chats. Reading does not require account authorization. Optional sending and replying use official OAuth.

The extension processes public chat messages, usernames, account and channel identifiers, badges, emotes and reply metadata. It reads supported channel URLs to find the chat, not to build browsing history. Display preferences, channel mappings and minimized controls are saved in browser storage; Chrome Sync may synchronize preferences. Public emote and badge caches are stored locally. Chat and unsent drafts are held in page memory.

When users authorize Twitch or Kick, access and refresh tokens and account identity are held in extension session storage. They are not exposed to the streaming page. The extension requests only permissions for chat sending, account identity, channel lookup and available emotes. It does not ask for platform passwords. Sending and replies transmit messages and reply identifiers to the chosen platform.

Kick authorization exchanges a short-lived authorization code and PKCE verifier, or a refresh token, through the publisher's HTTPS Cloudflare Worker at kick-twitch-chat-auth.chatplus-connect.workers.dev. The Worker forwards the exchange to Kick and returns tokens to the browser. The publisher client secret stays on Cloudflare. The Worker code does not intentionally persist credentials or chat messages, and does not receive chat messages. Cloudflare and the platforms may process network metadata and operational logs; credential payloads must not be logged. The Twitch extension communicates directly with Twitch for authorization.

Chat reading uses Kick, Twitch, their realtime services and image CDNs, and 7TV. Those services may receive ordinary network metadata and requested channel identifiers. Some browser requests to Kick may automatically include existing cookies; the extension does not intentionally extract them. Third-party privacy policies apply.

The publisher does not sell data or use it for advertising, unrelated purposes, creditworthiness or lending. Data is used for the stated extension purpose and necessary operation. Disconnect clears the local session; revoke authorization in the platform's own account settings to invalidate access. Browser restart clears session storage. Uninstalling or clearing extension data removes local preferences and caches, subject to Chrome Sync settings.

Contact the publisher using the Chrome Web Store support contact when available. The hosted Kick authorization implementation is under development and requires deployment and end-to-end testing before public release.

Kick sign-in uses a regular browser tab. During a pending sign-in, a temporary browser request rule intercepts only the registered Kick callback in that authorization tab and returns it to an extension-owned page. The PKCE verifier, state and pending tab identifier are stored in session storage; the rule and pending data are removed when authorization completes, expires or is cancelled. The rule does not inspect general browsing traffic.

The optional quick emote row saves the names, IDs, usage counts and last-use times of recognized emotes sent successfully through the extension, scoped to the selected platform and channel, in local browser storage. It does not save the associated message text or transmit this history to the publisher.

User cards and active chatter counts use a bounded, in-memory buffer of public messages received by the current chat pane. Individually deleted messages already received can be revealed on request during that pane's lifetime. Ban, timeout and clear events discard relevant buffered message text. No external chat log service is contacted and no chat history is persisted to disk or sent to the publisher. Changing channels or refreshing the page clears the buffer.

The linked viewer indicator requests public live-stream metadata about once per minute while the chat pane is visible. Twitch Cheermote metadata may be requested with existing authorization. Moderation activity holds at most 200 observed event summaries in tab memory, not a private audit log or permanent storage. Chat hyperlinks open only on user interaction.

Moderation activity may retain a bounded snapshot (up to 20 preceding locally received messages and the individually deleted message) per observed action, in addition to action metadata including moderator identity when provided, duration and reason. Context is hidden until explicitly expanded and kept only in tab memory for up to 200 events; cleared on channel reset, page refresh, or corresponding platform chat clear. This is separate from normal chat history, which is still purged by bans, timeouts and clears. No private logs are fetched or transmitted.
