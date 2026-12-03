# Chrome Web Store

Field by field, in the order of the Chrome Web Store developer dashboard, for Clave 0.1.0.

## Package

Upload `clave-0.1.0-chrome.zip` from the [v0.1.0 GitHub release](https://github.com/eoussama/clave/releases/tag/v0.1.0).

## Store listing

- **Description:** the description in [description.md](./description.md#description). Chrome shows the manifest's summary above it, in each language Clave has.
- **Category:** Productivity → Tools
- **Language:** English (the manifest's own languages are listed on their own)
- **Store icon:** [`../icons/icon-128.png`](../icons/icon-128.png)
- **Global promo video:** https://youtu.be/L8-oB8Kwr1s
- **Screenshots** (1280 × 800, in this order): [`1-overview`](../screenshots/1-overview.png), [`2-copy-as`](../screenshots/2-copy-as.png), [`3-pages-snippets`](../screenshots/3-pages-snippets.png), [`4-encrypted`](../screenshots/4-encrypted.png), [`5-everywhere`](../screenshots/5-everywhere.png)
- **Small promo tile** (440 × 280): [`../promo/promo-small-440x280.png`](../promo/promo-small-440x280.png)
- **Marquee promo tile** (1400 × 560): [`../promo/promo-marquee-1400x560.png`](../promo/promo-marquee-1400x560.png)
- **Official URL:** https://clave.ouss.es
- **Homepage URL:** https://clave.ouss.es
- **Support URL:** https://to.ouss.es/clave/support (the GitHub issues)

## Privacy practices

### Single purpose

> Keep what the user copies at hand: save text, screenshots and files as clips, find them and copy them back from the browser toolbar, with text clips synced through the browser account.

### Permission justifications

- **storage:** Saves the user's clips and settings in the browser's extension storage, synced through their browser account. Local storage keeps clips that stay on the device, a small picture of each image clip, and when and how often each clip was copied there, for the "recently used" and "most used" orders; that use is never synced. Session storage, held in memory only, keeps the 15-minute unlock after the PIN is entered.
- **unlimitedStorage:** Keeps the screenshots and files the user pastes into Clave, held in the extension's own IndexedDB on the device and never synced, from being cleared when the disk runs low. Each is at most 25 MB.
- **alarms:** Finishes writing recent changes to sync shortly after the popup closes, while staying within the browser's sync rate limits, and, once an hour, deletes the clips past the time the user chose to keep them, and the files of clips deleted.
- **contextMenus:** Adds "Save as Clip" to the right-click menu on selected text and in fields, and "Paste a Clip" to the one in fields, listing the titles of up to ten of the user's text clips (never sensitive ones).
- **activeTab:** When the user picks "Save as Clip" or "Paste a Clip", lends Clave that one tab for that one click, so it can read the field or put the clip in it. Clave can't see pages otherwise.
- **scripting:** Runs, on that tab and only on that click, the small function that reads the right-clicked field ("Save as Clip") or puts the chosen clip into it ("Paste a Clip"), asking for a snippet's fields first. Nothing is injected on its own, and no page is read otherwise.
- **Address bar keyword** (`omnibox: { keyword: "clave" }` in the manifest, if asked): typing "clave" and a space in the address bar searches the user's clips there, on the device. What's typed after the keyword goes to Clave only, and a sensitive clip's content is never shown.

No host permissions are requested, none of these shows a warning at install, and the extension runs no remote code.

### Remote code

> No, I am not using remote code.

### Data usage

- **Collected data:** none. Check none of the boxes (personally identifiable information, health, financial, authentication, personal communications, location, web history, user activity, website content). Clips, screenshots and files stay in the browser's own storage, and text clips are synced by the browser, never sent to the developer.
- **Certify** all three statements: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.
- **Privacy policy URL:** https://clave.ouss.es/privacy/ (the same text as [PRIVACY.md](../../PRIVACY.md), which the page is built from)

## Distribution

- **Visibility:** Public
- **Regions:** All regions
