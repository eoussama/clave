# Store listing

Text and answers for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons (AMO). Upload the zips from the GitHub release: `chrome` for Chrome, `edge` for Edge, and `firefox` plus `sources` for Firefox.

## Name

Clave

## Summary

Chrome allows 132 characters, AMO 250.

> The only clipboard manager that matters. Save what you copy, find it in a keystroke, and keep secrets behind a PIN.

## Description

> Clave keeps what you copy at hand. Save a piece of text once, find it in a keystroke, and copy it back with a click. Open it from the toolbar or with Alt+Shift+C.
>
> • A click on a clip copies it. Its menu (right-click, or the menu key) copies it trimmed, on one line, in UPPERCASE, lowercase or Title Case, or as pretty JSON, and opens, edits, pins, shows as a QR code, keeps on the device, selects or deletes it.
> • Save clips with an optional title and tags. Press Ctrl+V in the popup to save what you just copied. Saving the same text again brings its clip back to the top instead of keeping it twice.
> • Newest first, oldest first, recently used, most used, by title, or in your own order: drag clips, or move them with Alt+Up and Alt+Down. Pinned clips stay on top.
> • Select several clips to copy, pin, export or delete them together. A delete can be undone for a few seconds.
> • Search by title, tag or content.
> • Clips are tagged with what they hold: an email address, a link, a color (shown as a swatch), code, a number, a password or a snippet.
> • Snippets fill themselves in as they're copied: {date}, {time} and {datetime} become the moment, and each {?Name} field is asked for.
> • Right-click selected text or a field on any page and pick "Save as Clip"; a password field's clip is saved as sensitive. "Paste a Clip", in a field's right-click menu, puts one of your clips right in it, snippets filled in.
> • Type "clave" and a space in the address bar to search your clips there.
> • Show a clip as a QR code, drawn on your device, to scan it onto a phone.
> • Sensitive clips are encrypted, in storage and in sync, with a key that only your PIN opens (ECDH P-256 and AES-256-GCM). The PIN is never stored, only a slow salted hash of it, and once entered it stays unlocked for 15 minutes. Sensitive clips are never offered to pages.
> • Clips you haven't changed for a while can go on their own, after a day, a week, 30 days, 90 days or a year, with a separate choice for sensitive clips. Pinned clips always stay.
> • Synced across your devices through your browser account. No sign-up, no servers, no tracking. Clips too large for sync, or that you choose to keep, stay on the device.
> • Export and import JSON backups. Swift TODO backups import too.
> • In English, French, Spanish, German, Italian, Brazilian Portuguese and Arabic (right to left), following your browser's language, or the one you pick in the settings.
> • Light and dark, fully usable from the keyboard (press ? for the shortcuts) and with screen readers, with text at WCAG AA contrast.
> • Works on Firefox and Edge for Android.
>
> Clave is free and open source: https://to.ouss.es/clave/github
> If it saves you time, you can leave a tip: https://to.ouss.es/tip

## Languages

The popup, the right-click menu entries and the extension's name and summary in the stores come in seven languages, from the extension's own `_locales`: English, French, Spanish, German, Italian, Brazilian Portuguese and Arabic. The description above is in English only; the stores show it to every language unless a translation is added in their dashboards.

Clave shows in the browser's language unless another is picked in its settings. A language picked there applies to the popup, its pages, the right-click menu entries and the address bar's hint. The extension's name, its toolbar tooltip and its shortcut's description stay in the browser's language, since the browser reads those from the manifest.

## Store pages

| Store | Link |
| --- | --- |
| Chrome Web Store | https://to.ouss.es/clave/chrome |
| Microsoft Edge Add-ons | https://to.ouss.es/clave/edge |
| Firefox Add-ons | https://to.ouss.es/clave/firefox |

Everything links to the short links, which the redirector counts; a store page that changes is updated there alone. The website's buttons and its structured data take them from [`site/stores.json`](../site/stores.json). A store left as `""` there sends its buttons to the GitHub release instead. One set to `"soon"` shows as coming soon, with no button, and is left out of the structured data. Chrome is set that way until the Chrome Web Store lets the account publish another extension; then put `https://to.ouss.es/clave/chrome` back.

## Website and trailer

- Website (Chrome's and Edge's "Official URL" or "Website", AMO's "Homepage"): https://clave.ouss.es
- Support (AMO's "Support site"): https://to.ouss.es/clave/support, leading to the GitHub issues
- Source code: https://to.ouss.es/clave/github
- Tips: https://to.ouss.es/tip, which leads to https://paypal.me/OussamaEssamadi, the PayPal link in `.github/FUNDING.yml`. The extension's settings (in their About section) and the website link to the short one. AMO's "Contributions URL", which adds a "Support this developer" button, only takes a few sites, PayPal among them, so it gets the PayPal link itself: https://paypal.me/OussamaEssamadi. Chrome and Edge have no such field, so the short link is at the end of the description.
- Promo video (Chrome and Edge only accept a YouTube link, so not the short one): the trailer's YouTube link, once it's uploaded (see [branding](../branding/README.md#trailer))
- Trailer link to share anywhere else: https://to.ouss.es/clave/trailer

## Category

- Chrome Web Store: Productivity → Tools
- Edge Add-ons: Productivity
- Firefox Add-ons: Other (tags: clipboard, productivity, snippets)

## Single purpose (Chrome)

> Keep the text the user copies at hand: save it as clips, find them and copy them back from the browser toolbar, synced through the browser account.

## Permission justifications (Chrome, Edge)

- **storage**: Saves the user's clips and settings in the browser's extension storage, synced through their browser account. Local storage keeps clips that stay on the device, and when and how often each clip was copied there, for the "recently used" and "most used" orders; that use is never synced. Session storage, held in memory only, keeps the 15-minute unlock after the PIN is entered.
- **alarms**: Finishes writing recent changes to sync shortly after the popup closes, while staying within the browser's sync rate limits, and, once an hour, deletes the clips past the time the user chose to keep them.
- **contextMenus**: Adds "Save as Clip" to the right-click menu on selected text and in fields, and "Paste a Clip" to the one in fields, listing the titles of up to ten of the user's clips (never sensitive ones).
- **activeTab**: When the user picks "Save as Clip" or "Paste a Clip", lends Clave that one tab for that one click, so it can read the field or put the clip in it. Clave can't see pages otherwise.
- **scripting**: Runs, on that tab and only on that click, the small function that reads the right-clicked field ("Save as Clip") or puts the chosen clip into it ("Paste a Clip"), asking for a snippet's fields first. Nothing is injected on its own, and no page is read otherwise.
- **Address bar keyword** (`omnibox: { keyword: "clave" }` in the manifest, not a permission): typing "clave" and a space in the address bar searches the user's clips there, on the device. What's typed after the keyword goes to Clave only, and a sensitive clip's content is never shown.

No host permissions are requested, none of these shows a warning at install, and the extension runs no remote code.

## Data usage (Chrome privacy practices)

- Collected data: none. Check none of the boxes (personally identifiable information, health, financial, authentication, personal communications, location, web history, user activity, website content). Clips stay in the browser's own storage and are synced by the browser, never sent to the developer.
- Certify all three statements: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.
- Privacy policy URL: https://clave.ouss.es/privacy/ (the same text as [PRIVACY.md](../PRIVACY.md), which the page is built from)

Edge asks the same in its "Privacy policy" and data sections: no data collected, with the same policy URL.

## Data collection (Firefox)

The manifest declares `data_collection_permissions: { required: ["none"] }`, so AMO shows that no data is collected.

## Notes for reviewers (Firefox)

> Built with WXT, Svelte and Sass. To rebuild from the sources zip: install Node.js 24 and pnpm 12, run `pnpm install`, then `pnpm zip:firefox`. The output is in `.output/firefox-mv3`.
>
> The add-on has no `innerHTML` assignments: Svelte is set to build the DOM node by node (`fragments: "tree"` in `wxt.config.ts`). User text is only ever set as text. QR codes are drawn on the device (the `uqr` package); nothing is fetched.

## Screenshots

Five 1280 × 800 screenshots, the icons and the promo tiles for all three stores are in [branding/](../branding/README.md), with a table of which file goes where.
