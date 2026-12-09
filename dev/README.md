# Private live development installation (Windows)

Install Node.js 22+ and [GitHub CLI](https://cli.github.com/). Sign into GitHub CLI as BRANDZ0:

```powershell
gh auth login --hostname github.com --web
```

Download dev/update.mjs from this private repository to Downloads. Run in PowerShell:

```powershell
node "$HOME\Downloads\update.mjs" --startup --refresh-tabs
```

The optional --startup flag creates a per-user Windows Startup shortcut. The optional --refresh-tabs flag refreshes Kick/Twitch tabs after an extension update (this interrupts playback). Omit either flag if unwanted. Keep the updater running. Once it prints the installed build, disable the old unpacked extension and load this stable directory using Chrome's Load unpacked button:

```text
%LOCALAPPDATA%\KickTwitchChatPlusDev\extension
```

The updater checks successful main-branch build artifacts once per minute, stages and validates the browser package before swapping it into place, and keeps the previous build. The private dev extension checks a loopback-only version signal and reloads itself when the build changes. No OAuth tokens or remote code are served by that version endpoint. The updater never publishes to the Chrome Web Store and is not shipped in store packages. A failed build is not installed. Changes to browser permission scope require manual review.

The account companion is a separate process; extension reloads may clear its temporary pairing. This dev setup is experimental; live Windows and Chrome reload testing remains necessary. To stop automatic updates, close the updater window and delete its shortcut in shell:startup. To uninstall, remove the Dev extension in Chrome.
