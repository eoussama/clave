# Store listing

Text and answers for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons (AMO). Upload the zips from the GitHub release: `chrome` for Chrome, `edge` for Edge, and `firefox` plus `sources` for Firefox.

Lines marked _(new)_ describe features added in December 2026; check each one shipped as described before submitting.

## Name

Clave

## Summary

Chrome allows 132 characters, AMO 250.

> The only clipboard manager that matters. Save what you copy, find it in a keystroke, and keep secrets behind a PIN.

## Description

> Clave keeps what you copy at hand. Save a piece of text once, find it again in a keystroke, and copy it back with a click. Open it from the toolbar or with Alt+Shift+C.
>
> • Save clips with an optional title and tags. Press Ctrl+V in the popup to save what you just copied.
> • Right-click selected text or a field on any page and pick "Save as Clip". A password field's clip is saved as sensitive.
> • Paste a clip into any page's field from its right-click menu.
> • Search titles, tags and content as you type, and click a clip to copy it back.
> • Links, emails, numbers and passwords are recognized and tagged as they're saved, with previews of links, colors and code.
> • Pin clips to the top, sort them by newest, most used or recently used, or drag them into your own order.
> • A right-click menu on every clip, several clips selected at once, and undo after a delete.
> • Snippets with placeholders, like today's date or fields to fill in.
> • Copy a clip transformed: in UPPERCASE, lowercase, trimmed, or as JSON.
> • Send a clip to your phone with a QR code.
> • Search your clips from the address bar: type "clave", a space, then what you're looking for.
> • Sensitive clips stay hidden behind a PIN and are encrypted with it. The PIN is never stored, only a slow salted hash of it, and once entered it stays unlocked for 15 minutes.
> • Clips can expire on their own, and the same text is never saved twice.
> • Synced across your devices through your browser account. No sign-up, no servers, no tracking. Clips too big for sync, or that you choose to keep, stay on the device.
> • Export and import JSON backups. Swift TODO backups import too.
> • Light and dark, in your language, fully usable from the keyboard (press ? for the shortcuts) and with screen readers, and calm when your system asks for less motion.
> • Works on Firefox and Edge for Android.
>
> Clave is free and open source: https://to.ouss.es/clave/github
> If it saves you time, you can leave a tip: https://to.ouss.es/tip

New in this description _(new)_: pasting into a page, previews, pinning, sorting and drag and drop, the clip menu, selecting several, undo, snippets, copy transforms, the QR code, the address bar search, encryption, expiry, no duplicates, and translations.

## Store pages

| Store | Link |
| --- | --- |
| Chrome Web Store | https://to.ouss.es/clave/chrome |
| Microsoft Edge Add-ons | https://to.ouss.es/clave/edge |
| Firefox Add-ons | https://to.ouss.es/clave/firefox |

Everything links to the short links, which the redirector counts; a store page that changes is updated there alone. The website's buttons and its structured data take them from [`site/stores.json`](../site/stores.json); a store left as `""` there sends its buttons to the GitHub release instead.

## Website and trailer

- Website (Chrome's and Edge's "Official URL" or "Website", AMO's "Homepage"): https://clave.ouss.es
- Support (AMO's "Support site"): https://to.ouss.es/clave/support, leading to the GitHub issues
- Source code: https://to.ouss.es/clave/github
- Tips (AMO's "Contributions URL", which adds a "Support this developer" button; Chrome and Edge have no such field, so it's at the end of the description): https://to.ouss.es/tip
- Promo video (Chrome and Edge only accept a YouTube link, so not the short one): the trailer's YouTube link, once it's uploaded (see [branding/video](../branding/video/README.md))
- Trailer link to share anywhere else: https://to.ouss.es/clave/trailer

## Category

- Chrome Web Store: Productivity → Tools
- Edge Add-ons: Productivity
- Firefox Add-ons: Other (tags: clipboard, productivity, snippets)

## Single purpose (Chrome)

> Keep the text the user copies at hand: save it as clips, find them and copy them back from the browser toolbar, synced through the browser account.

## Permission justifications (Chrome, Edge)

- **storage**: Saves the user's clips and settings in the browser's extension storage, synced through their browser account. Session storage holds the 15-minute unlock after the PIN is entered.
- **alarms**: Finishes writing recent changes to sync shortly after the popup closes, while staying within the browser's sync rate limits _(new: and removes clips that were set to expire, once they do)_.
- **contextMenus**: Adds "Save as Clip" to the right-click menu on selected text and in fields _(new: and the menu that pastes a clip into a field)_.
- **activeTab** and **scripting**: When the user picks "Save as Clip" in a field, reads that one field (the part selected, or all of it) on that tab, once _(new: and when the user picks a clip to paste, writes it into that field)_. The browser grants the tab only for that click; nothing runs on pages otherwise.

If the address bar search ships with these, add them _(new)_:

- **clipboardWrite**: Copies the clip picked in the address bar's `clave` search to the clipboard, since no Clave page is open to do it there.
- **offscreen** (Chrome and Edge): Opens a hidden extension page for that one copy, since the background service worker has no clipboard access. It closes right after.

The address bar keyword itself (`omnibox` in the manifest) is not a permission and needs no justification.

No host permissions are requested, and the extension runs no remote code.

## Data usage (Chrome privacy practices)

- Collected data: none. Clips stay in the browser's own storage and are synced by the browser, not sent to the developer.
- Certify all three statements: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.
- Privacy policy URL: https://clave.ouss.es/privacy/ (the same text as [PRIVACY.md](../PRIVACY.md), which the page is built from)

## Data collection (Firefox)

The manifest declares `data_collection_permissions: { required: ["none"] }`, so AMO shows that no data is collected.

## Notes for reviewers (Firefox)

> Built with WXT, Svelte and Sass. To rebuild from the sources zip: install Node.js 24 and pnpm 12, run `pnpm install`, then `pnpm zip:firefox`. The output is in `.output/firefox-mv3`.
>
> The add-on has no `innerHTML` assignments: Svelte is set to build the DOM node by node (`fragments: "tree"` in `wxt.config.ts`). User text is only ever set as text.

## Screenshots

Five 1280 × 800 screenshots, the icons and the promo tiles for all three stores are in [branding/](../branding/README.md), with a table of which file goes where.
