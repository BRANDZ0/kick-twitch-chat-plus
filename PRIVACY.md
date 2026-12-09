# Privacy policy — Kick + Twitch Chat Plus

Publisher: BRANDZ0  
Last updated: December 9, 2026

## Purpose

Kick + Twitch Chat Plus combines live chat from Kick and Twitch and supports optional authorized messages and replies. Reading merged chat does not require connecting an account. Sending requires user authorization. Twitch supports direct browser OAuth once the publisher app is registered; Kick uses the optional local companion in the current development build.

## Data handled and purpose

- Platform usernames, account and channel identifiers, badges, chat messages, reply metadata and emotes are processed to display chat and route messages correctly. The extension reads the current channel URL on supported streaming sites to identify the channel; it does not maintain a browsing history.
- When users choose to send, their message and optional parent message ID are transmitted to the local companion and the selected platform. The platform may retain or publicly display the message under its own policies.
- The extension stores display preferences, collapsed composer state and channel mappings in Chrome sync storage; if Chrome Sync is enabled, these settings can sync through Google. Public badge and emote caches are stored locally. Chat rows and unsent drafts are held in page memory, not intentionally stored in a persistent chat archive.
- Direct Twitch OAuth stores the access and refresh tokens, account ID/name, expiration and validation timestamp in extension session storage; the public client ID is stored in extension local storage. The extension sends the token only to Twitch's official authorization and API servers. A temporary pairing key is stored in extension session storage. The optional companion keeps OAuth tokens and connected account identity in process memory. Developer application credentials supplied by the user reside in the companion's local configuration file until the user deletes it. Authorization takes place on official platform login pages. The extension does not request platform passwords.

## Network requests and sharing

The extension communicates with Kick and Twitch APIs, chat services, their image CDNs, Kick's realtime/Pusher services, and 7TV APIs/CDNs to obtain channel metadata, chat messages, emotes and badges. These services can receive channel identifiers, normal network metadata such as IP addresses, and data needed to perform the requested functionality. Some Kick requests may include existing Kick session cookies automatically through the browser; the extension does not intentionally read or store those cookies.

For Kick sending, the extension communicates with the companion at http://127.0.0.1:18743, on the user's own computer. The companion exchanges OAuth credentials and submits messages to the official Kick or Twitch APIs over HTTPS. No developer-operated remote chat relay or analytics service is included in the current implementation.

Third-party services handle requests according to their own privacy policies. The publisher does not sell user data, use it for advertising, or use it for creditworthiness or lending purposes. Data is used for the extension's stated purpose and necessary operation, consistent with the Chrome Web Store User Data Policy and Limited Use requirements.

## Retention and user controls

Closing or navigating away from a stream clears its in-memory chat and drafts. Restarting the companion clears its in-memory tokens and requires reconnecting. Disconnect in Accounts to forget a local session, and revoke the application's access in platform account settings if desired. Browser settings and caches can be removed by clearing extension data or uninstalling it; synced settings are subject to Chrome Sync controls. Delete the companion's local configuration file when it is no longer needed.

## Changes and contact

This policy will be updated before changes to data handling are released. Contact the publisher using the support contact on the Chrome Web Store listing once it is available.

This policy describes the current experimental extension and companion. Live integration testing and release review are still pending.
