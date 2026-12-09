<div align="center">

<img src="docs/banner.svg" alt="Kick + Twitch Chat Plus — Two platforms, one conversation" width="100%">

# Kick + Twitch Chat Plus

**Read, send and reply across Kick and Twitch without leaving your current stream.**

![Version](https://img.shields.io/badge/version-1.4.4-9147ff)
![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-53fc18)
![Status](https://img.shields.io/badge/status-private%20prototype-64748b)

</div>

> **Development status:** Private, experimental build. The messaging and OAuth code is implemented but has not been verified with live authenticated accounts or tested in a real browser. Do not treat it as a production-ready or security-audited extension.

## Overview

Keep the native Kick or Twitch video player while using a shared chat pane. The extension adds a separate message composer for either platform, with native threaded replies, emote selection and explicit account status. No streamer-side setup is needed.

![Illustrative merged chat interface](docs/interface-concept.svg)

*Interface concept, not a screenshot of a tested build.*

## Features

| Feature | Implementation |
| --- | --- |
| Combined chat on Kick and Twitch | Inherited upstream reader |
| Send to either platform | New authenticated composer |
| Native threaded replies | Original platform and message ID |
| Reply destination lock | Prevents sending a reply to the wrong service |
| Account connections | Separate Twitch and Kick OAuth sessions |
| Drafts | Separate by platform; reset on channel changes |
| Emotes | Twitch user emotes, observed native Kick emotes, 7TV global/channel |
| Native chat controls | Retained through the original UI and Native toggle |
| Send protection | Per-platform rate limit, no automatic retries |
| Channel mapping | Existing popup supports different streamer usernames |

### Existing settings

<img src="docs/settings-popup.png" alt="Original extension settings popup" width="300">

*Upstream settings screenshot. The additional Accounts button opens the new account settings.*

## Version 1.4.1: account and scroll improvements

The Twitch panel now uses an independent bounded viewport and bottom-aligned live chat. Direct Twitch authorization uses the official Twitch OAuth flow; no local companion is needed for Twitch after registering the publisher app. Until the publisher sets its public client ID in `src/direct-auth.js`, developers can set a public client ID in Accounts > Developer setup. Register the exact redirect shown there. Kick still needs the optional companion until a secure hosted authorization exchange is configured. Existing website login may speed up consent but does not itself grant extension access. The older local setup below applies to Kick; its Twitch configuration is legacy.

## Getting started (Windows)

Requirements: Chrome or Chromium, Git, Node.js 22+, and your own Twitch/Kick developer applications for sending.

### 1. Clone the private repository

```powershell
git clone https://github.com/BRANDZ0/kick-twitch-chat-plus.git
cd kick-twitch-chat-plus
```

The extension is already integrated. No patch installer or build step is required.

### 2. Register developer applications

| Platform | Developer console | Redirect URI |
| --- | --- | --- |
| Twitch | [Twitch Developer Console](https://dev.twitch.tv/console/apps) | `http://127.0.0.1:18743/callback/twitch` |
| Kick | [Kick Developer Settings](https://kick.com/settings/developer) | `http://127.0.0.1:18743/callback/kick` |

Use confidential/server-side OAuth applications. Twitch scopes: `user:write:chat user:read:emotes`. Kick scopes: `chat:write channel:read user:read`. If the console rejects the redirect, follow provider documentation rather than circumventing validation. Twitch developer registration may require 2FA.

### 3. Configure the local companion

```powershell
Copy-Item bridge/config.example.json bridge/config.local.json
notepad bridge/config.local.json
node bridge/server.mjs
```

Enter the four client ID/secret values in the local JSON file before starting Node. Leave a platform blank if you do not need it. Never commit the real configuration. Copy the temporary pairing key printed in the terminal and keep that terminal open.

### 4. Install the browser extension

1. Disable the original Kick + Twitch Chat extension.
2. Navigate to `chrome://extensions` and enable Developer mode.
3. Select **Load unpacked**, then the cloned repository folder containing manifest.json.
4. Open the new extension's Details > Extension options. Paste the pairing key, then click Pair.
5. Connect Twitch and/or Kick using the official OAuth pages. Refresh account status.
6. Open a stream on either platform. If usernames differ, set their mapping in the original popup.

### 5. Send and reply

Use the new composer within the merged pane, not the native site's input. Choose the target platform and send a message. To reply, hover over a message and click the reply arrow. The destination locks to the original service until the reply is sent or canceled. Only genuine UUID message IDs are eligible. The actual chat feed displays successful messages; there is no simulated local echo.

The emote picker includes available Twitch account emotes, native Kick emotes observed in the current chat, and 7TV channel/global emotes. Kick availability is not guaranteed. The native input remains available for its own platform.

## Architecture and security

```mermaid
flowchart LR
    A[Kick or Twitch page] --> B[Merged chat and composer]
    B --> C[MV3 service worker]
    C --> D[Loopback-only Node bridge]
    D --> E[Twitch official API]
    D --> F[Kick official API]
```

The local service binds only to 127.0.0.1:18743. A random per-start pairing key protects requests; OAuth credentials remain in memory in the service. Kick uses PKCE, and both flows use single-use OAuth state. API destinations are fixed. No password collection, cookie extraction or remote third-party relay is added by the upgrade. The inherited read-only code has not been fully audited. Never expose the local port to the internet or commit secrets.

Restarting Chrome requires pairing again; restarting Node requires pairing and reconnecting accounts. Disconnect removes the local session, but revoke app authorization on the platform itself to invalidate access.

## Testing

```powershell
node --test bridge/logic.test.mjs
Get-ChildItem src,bridge -Recurse -Include *.js,*.mjs | ForEach-Object { node --check $_.FullName }
```

The original prototype's six message validation tests passed locally. Live login, sends, replies, navigation, rejection handling and browser layout still need end-to-end testing. Test only in channels where you are authorized to send messages.

## Project structure

```text
bridge/            Local OAuth and official API service, payload tests
src/               Upstream chat reader and new interactive composer
popup/             Original channel mapping and display settings
icons/             Extension icons
docs/              Interface concept, screenshot and upstream attribution
ktw2-options.html  Account pairing and login
manifest.json      Chrome MV3 extension configuration
```

## 1.3.3 beta changes

- Detects Twitch native and 7TV message containers; remounts after chat replacement.
- Keeps the native composer available while disconnected; opens the compact merged composer when connected and requested.
- Verifies the pairing key before saving; detects offline or expired pairing and refreshes on tab focus.
- Adds a guided Accounts page with per-platform connection states.

These changes still require live browser testing, particularly with 7TV enabled.

## Roadmap and limitations

- [ ] Live OAuth and browser integration tests for both platforms
- [ ] Validate Kick reply and native emote payloads in a real channel
- [ ] Complete Kick account-specific emote inventory
- [ ] BTTV, FFZ and personal 7TV emotes
- [ ] Improve accessibility and emote keyboard navigation
- [ ] Harden inherited WebSocket destinations and audit the entire extension

The inherited Kick read transport uses unofficial endpoints; either platform may change its behavior. Twitch shared chat and platform moderation rules still apply. This is an experimental extension, not affiliated with Kick or Twitch.

## Attribution

Based on [abilliontokens/kick-twitch-chat](https://github.com/abilliontokens/kick-twitch-chat), upstream 1.2.0. The original documentation is retained in [docs/upstream-readme.md](docs/upstream-readme.md). The upstream repository did not declare a license when inspected. Keep this copy private and obtain permission before distribution. No changes were made to the upstream repository.

API references: [Twitch chat](https://dev.twitch.tv/docs/api/reference/chat/#send-chat-message) · [Twitch OAuth](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/) · [Kick chat](https://docs.kick.com/apis/chat) · [Kick OAuth](https://docs.kick.com/getting-started/generating-tokens-oauth2-flow).

## Version 1.4.2

The cross-platform controls can be minimized with the arrow at their right edge. The preference is remembered separately for Kick and Twitch. Selecting a reply expands the controls. Twitch uses authorization code + PKCE and refreshes access tokens within the browser session. The publisher still needs to register its own public Twitch application; Kick still requires a configured companion or a future hosted token exchange.

## Version 1.4.3

The publisher's public Twitch application ID is built in. Users can click Connect Twitch directly without entering a client ID. The registered redirect URI must match the installed extension ID; the Web Store item and unpacked development install have separate redirect URIs. Live authorization testing is still required. Kick hosting is not yet configured.

## 1.4.4 — Hosted Kick authorization

Both account buttons now use official OAuth. Kick's token exchange Worker must be deployed using [the deployment guide](cloudflare/README.md). No local companion is required in this version. Older companion instructions above are historical and do not apply to this build. Kick requires the official Chrome Web Store extension ID; use the public manifest key for unpacked tests. Live testing and public release remain pending.

## 1.4.7 — Kick authorization in a normal browser tab

Kick now uses a tab-scoped, temporary declarative redirect to an extension-local callback instead of the Chrome Identity popup. The registered Kick callback and deployed token exchange remain unchanged. Twitch authorization is unchanged. This avoids the reported rendering problem in the special popup; a live browser test is required.

## 1.4.8 — Correct Kick application identifier

Corrects the public Kick application ID against the developer dashboard. The hosted Worker and browser must both use the corrected ID. The previous typo caused Kick's authorization page to reject the application before token exchange. Live testing is required.

## 1.4.9 — Kick token exchange compatibility and diagnostics

Uses explicit form-encoded request bodies and JSON negotiation for Kick OAuth, safely reports fixed diagnostic codes and upstream HTTP status, and handles token parsing and optional refresh rotation. No credential payloads or raw upstream errors are logged or displayed. Live authorization testing is required.

## 1.5.0 — Cleaner composer and platform-aware quick emotes

Adds up to eight frequently used or suggested emotes above the message box, ranked independently by platform and channel. Usage is counted only after successful sends; no message text is persisted. The picker and shortcuts reset on destination changes, and identified native Kick composer/emote strips are suppressed while the extension editor is open and restored when it closes. Timestamps default to off; the existing setting still enables them. Existing account authentication is unchanged. Native DOM compatibility requires live verification.

## 1.5.1 — Bottom controls and one-click emote replies

Moves the platform/account controls below the composer and status inside the merged chat pane. Native Twitch controls remain untouched; on Kick only identified text input/send and emote strips are suppressed when possible, never a containing native composer or known reward controls. The quick emote row sends an individual emote immediately to the current channel or locked reply, preserving unsent text; the full picker inserts into the draft. Successful sends update scoped usage. Native emotes are prioritized when usage is equal. Live layout and platform-specific emote entitlement still need verification.

## 1.5.2 — Collapsed by default

The cross-platform composer starts minimized on both sites and resets to minimized when changing channels. Manual expansion is temporary for the current pane; replying expands it automatically without changing future defaults. Previous saved expansion preferences are ignored. Authentication and native controls are unchanged.

## 1.5.3 — Moderation, subscriptions and badge improvements

Normalizes Twitch IRC CLEARMSG, CLEARCHAT and USERNOTICE and Kick public realtime deletion/clear/ban/unban/subscription/gift/host aliases. Adds optional Kick chatroom gift subscription, cross-feed deduplication and bounded tombstones to prevent deleted messages from returning through backfill. Deleted text is removed, not exposed. Adds compact event labels and a green verified icon fallback; prefers native badge artwork and honors hidden badge metadata. Sources: Twitch IRC documentation; public Kick event descriptions in kicksdk/docs/KICK.md and streamer-bot-kick-socket/docs/WEBSOCKET-EVENTS.md. Implementation is original; no third-party code copied. Kick realtime delivery is unofficial and event completeness is not guaranteed; live validation required. Twitch unban events are not available through anonymous IRC.

## 1.5.4 — User cards, local deletion reveal and observed active chatters

Username clicks open a platform-specific in-pane card with up to 100 recent messages drawn from a bounded 2,500-message per-pane memory buffer. Individual deleted messages previously observed can be revealed manually; bans/timeouts/clears discard relevant cached history. No remote deleted content is requested. Counts show unique observed message authors in a rolling five-minute window, not connected users or viewers. Inspired by Chatterino user cards and chatter counts, with original implementation. Twitch's full chatters endpoint requires moderator authorization; no new scopes or network endpoints. User-card layout requires live verification.

## 1.5.5 — Native-footer dock and single composer

Mounts the extension composer in a separate flow-layout dock at the bottom of a confirmed native vertical chat column, after native footer controls, rather than at the bottom of the message list. Detects native input by explicit selector/placeholder and no longer requires a visible send button inside its wrapper. Suppression is limited to safe input frames, send controls and nearby emote strips; points/rewards remain untouched. Native inputs return when minimized, closed, disconnected or switched to native mode. Falls back to the original pane location if a safe column cannot be identified. Both platform layouts need live DOM verification.

## 1.5.6 — Bounded chat footer and scroll stability

Replaces the external native-column dock (which could be clipped in fixed-height Kick layouts) with a compact footer inside the existing bounded merged pane, immediately above the native footer. The status/settings and active chatter counts move to this protected bottom region; settings open upward. The list alone flexes and scrolls, with upward wheel input pausing live following immediately. Native input suppression remains scoped to an open usable composer; no native layout nodes are moved or appended to. Native mode retains its top toggle. This prioritizes reliable scroll and visible controls over placing the toolbar below the site's final footer. Live browser layout verification remains required.

## 1.5.7 — Both active chatter counts beside the native viewer count

Moves the active-chatter display out of the merged chat pane and beside the visible native viewer count on Kick and Twitch. Displays separate platform counts of observed unique message authors in the last five minutes; unavailable feeds show a dash. No viewer count is changed, and no additional API scopes or requests are needed. The extension reattaches after native layout changes and removes the indicator when the pane is detached or native-only mode is selected. If no recognized visible viewer counter exists, the indicator is hidden rather than inserted in the wrong area. Placement references: eMulate8/TwitchVCRatio, Kick Fullscreen Chat (public DOM selectors); original implementation. Live website layout verification required.

## 1.5.8 — Compact Option A toolbar

Combines the connection indicators, platform shortcuts, settings, native mode and expand toggle into a single persistent row at the bottom of the bounded merged chat, above the site's native footer. The extension editor expands above this toolbar for cross-platform sends or replies, and its secondary controls appear only when expanded. Selecting the current site's platform collapses the extension composer and restores native input. Reply destinations are locked and minimizing cancels the pending reply while preserving typed drafts. Both active-chatter counts remain next to the native stream viewer counter (not inside chat). No permissions or authentication changes. Native input detection and final browser layout require live testing.

## 1.5.9 — Suppress the complete native Kick composer

Uses Kick's explicit chat-input wrapper, quick-emote holder and separate send button selectors before geometry heuristics. Suppresses these independently inside the current chatroom while the extension editor is usable, retaining the site's rewards/settings action row. Recognizes already hidden wrappers and re-scans after native DOM replacement; restores on collapse, native mode, disconnect or missing destination. Original implementation based on published selectors in Kick Third-Party Emotes, Kick Emote Picker, and Kick Fullscreen Chat. No native DOM moves, no new permissions or API calls. The exact current website layout still requires live browser validation.

## 1.5.10 — Native footer restore and cross-platform hiding

Uses the verified Kick footer structure (input wrapper, quick-emote strip, channel points, gift shop and chat settings) to hide the complete footer during cross-platform composition. Same-platform replies retain reward controls. Suppression is gated by the connected visible merged pane and clears stale extension markers; closing/minimizing returns to the native destination. Does not change the site's contenteditable, login or chat restrictions. Adds a real Chromium DOM/CSS regression using a reduced fixture matching the inspected footer structure. Live testing with Kick and 7TV is still required.

## 1.5.11 — Compact replies and Twitch native action suppression

Removes the redundant platform/account row and persistent connected notice from the composer. Account management and refresh are in the merged settings menu; the emote picker is an inline button, reply cancel is compact, and the input grows only when needed. Cross-platform composition on Twitch suppresses the verified native chat-input buttons container (points, bits, bonus, settings and send), restoring it on close or native selection. The same-site native reward controls remain accessible. Adds a Chromium regression fixture for Twitch native footer restoration. Live website testing is required.

## 1.5.12 — Reliable Twitch action-row detection and first-run composer

Finds Twitch's native chat-input buttons independently of its text input, including when the native input has been replaced. Adds a small Connect action to the existing footer until both accounts are connected. Explicit Twitch selection opens the extension composer even on Twitch; closing restores the native editor. Twitch global emotes load independently from user-specific entitlements and late 7TV sets are refreshed. No new OAuth scopes. Browser fixtures and mocked account tests are not a live signed-in test.

## 1.5.13 — Cross-platform viewers, rich cheers, links and moderation activity

Linked live viewer count next to the native metric, with active chatters separate. One-minute polling, official Twitch Helix when authorized, public metadata fallback. Native Twitch message layers made transparent during merged mode. Genuine Bits messages render animated Cheermotes using official channel catalog when available and standard Cheer fallback. HTTP(S) and www links are clickable. Settings → Moderation activity: up to 200 observed events, platform filters; not a privileged audit log. Original implementation based on Twitch docs, Chatterino, FriendlyChatExtension, Kixo and KickSDK. No new permissions. Live testing remains necessary.

## 1.5.14 — Moderation timeline

Settings → Moderation activity now shows structured action cards with target, actor when explicitly supplied, timestamps, timeout duration, reason/rules when supplied, AI moderation flag, platform and action filters, search and expandable context. Captures up to 20 preceding locally received messages plus the deleted message before moderation removes normal chat history; no remote historical lookup. Bounded to 200 events per session, cleared on channel reset and context purged on platform chat clear. Exact event/message IDs allow late metadata enrichment without guessing actor identities. Twitch anonymous IRC cannot identify moderators; authorized EventSub moderation access is not added in this release. References: Chatterino moderation/usercard, KickLib, KickSDK live event catalog, Twitch EventSub channel.moderate docs. Original implementation.
