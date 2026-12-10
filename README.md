<div align="center">

<img src="docs/banner.svg" alt="Chat Plus — Two platforms. One conversation." width="100%">

# Kick + Twitch Chat Plus

**One live chat for Kick and Twitch. Read, send and reply without leaving the stream.**

[![Chrome build](https://github.com/BRANDZ0/kick-twitch-chat-plus/actions/workflows/build-chrome.yml/badge.svg)](https://github.com/BRANDZ0/kick-twitch-chat-plus/actions/workflows/build-chrome.yml)
![Version 1.5.17](https://img.shields.io/badge/version-1.5.17-8d72e8)
![Manifest V3](https://img.shields.io/badge/Chrome-MV3-81e65e)

[Features](#features) · [Getting started](#getting-started) · [Privacy](PRIVACY.md) · [Report a problem](https://github.com/BRANDZ0/kick-twitch-chat-plus/issues)

</div>

## A single conversation

<img src="docs/chat-plus-preview.svg" alt="Illustration of merged chat, platform-aware replies and moderation activity" width="100%">

*Illustrative feature overview with sample chat data, not a live screenshot.*

## Features

- **Merged live chat** on either Kick or Twitch, with platform indicators, badges, emotes and clickable links.
- **Cross-platform messaging** using official account authorization. Choose a destination or reply to a specific message.
- **Compact composer** with frequently used emotes, separate drafts and a Native mode toggle.
- **Channel mapping** when a streamer uses different usernames on the two services.
- **Live metrics** for the linked platform's viewers and observed active chatters over the last five minutes.
- **Moderation activity** with platform/action filters, search, available actor metadata and locally observed prior messages.
- **Display preferences** for timestamps, badges, tints and platform markers.

<img src="docs/account-preview.svg" alt="Illustration of the extension popup and connected account controls" width="100%">

*Illustrative settings overview.*

## Getting started

The Chrome Web Store listing is not published yet. Development builds are available under [GitHub Actions](https://github.com/BRANDZ0/kick-twitch-chat-plus/actions); use only for testing while distribution rights are being resolved.

For a local development test:

1. Download the artifact from a successful build and extract the inner extension ZIP.
2. Open `chrome://extensions`, enable Developer mode and choose **Load unpacked**.
3. Select the folder containing `manifest.json`.
4. Visit a Kick or Twitch stream. Use the toolbar popup to map channel names if needed.
5. Choose **Connected accounts** to authorize either platform. Reading does not require connecting accounts.
6. Select Kick or Twitch in the compact chat toolbar to send; use **Native** to return to the site's original chat.

No local companion is required for the standard hosted setup. The manifest key preserves the registered extension identity for unpacked testing. Do not share account tokens or client secrets.

## Moderation and viewer data

Moderation activity is based on observed chat events, not a private moderator audit log. Actor names and reasons appear only when supplied by the platform. Twitch public IRC does not identify the acting moderator. Prior messages are limited to the current session. Viewer counts may be unavailable, and active chatters represent unique observed message authors, not all connected users.

## Privacy and architecture

OAuth uses the official authorization pages; no website passwords or login cookies are collected. Kick uses a hosted token exchange to keep the application secret out of the browser package. See [Privacy policy](PRIVACY.md) and the [Worker deployment documentation](cloudflare/README.md).

## Development and testing

```sh
node --test tests/*.test.mjs bridge/logic.test.mjs cloudflare/worker.test.mjs
```

The GitHub workflow runs syntax checks, unit tests, Chromium fixtures and packaging. Fixtures do not substitute for signed-in live testing. The packaged extension excludes local development and server files.

| Directory | Purpose |
|---|---|
| `src/` | Chat rendering, platform adapters, composer and moderation |
| `popup/` | Channel mapping and display settings |
| `cloudflare/` | Hosted Kick OAuth token exchange |
| `tests/` | Unit and browser regressions |
| `docs/` | Illustrations and [development history](docs/changelog.md) |

## Support and attribution

Report bugs in [this repository's issue tracker](https://github.com/BRANDZ0/kick-twitch-chat-plus/issues). Include browser version, extension version and steps to reproduce; redact tokens and personal information.

Based on [abilliontokens/kick-twitch-chat](https://github.com/abilliontokens/kick-twitch-chat), upstream 1.2.0. Original documentation is retained in [docs/upstream-readme.md](docs/upstream-readme.md). The upstream project has no declared license. Public distribution requires permission or replacement of inherited material; the refreshed interface does not resolve that requirement. This project is not affiliated with Kick or Twitch.

Official references: [Twitch API](https://dev.twitch.tv/docs/api/reference/) · [Kick API](https://docs.kick.com/).

