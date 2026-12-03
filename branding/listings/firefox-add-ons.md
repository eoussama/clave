# Firefox Add-ons (AMO)

Field by field, in the order of AMO's developer hub, for Clave 0.1.0.

## Upload

- **How to distribute:** On this site (listed on addons.mozilla.org)
- **Platforms:** Firefox and Firefox for Android
- **File:** `clave-0.1.0-firefox.zip` from the [v0.1.0 GitHub release](https://github.com/eoussama/clave/releases/tag/v0.1.0)
- **Source code:** Yes. Upload `clave-0.1.0-sources.zip` from the same release, since the add-on is built with a bundler.

## Describe the add-on

- **Name:** Clave
- **Add-on URL:** `clave` (https://addons.mozilla.org/firefox/addon/clave/)
- **Summary:** the summary in [description.md](./description.md#summary)
- **Description:** the description in [description.md](./description.md#description)
- **Categories:** Firefox: Other. Firefox for Android: Other.
- **Tags:** clipboard, productivity, snippets
- **Support email:** leave empty
- **Support website:** https://to.ouss.es/clave/support (the GitHub issues)
- **License:** Apache License 2.0
- **Privacy policy:** this add-on has one. Paste the text of [PRIVACY.md](../../PRIVACY.md), or link https://clave.ouss.es/privacy/.
- **Release notes:** the ones in [description.md](./description.md#release-notes-for-010)

## Notes to reviewers

> Built with WXT, Svelte and Sass. To rebuild from the sources zip: install Node.js 24 and pnpm 12, run `pnpm install`, then `pnpm zip:firefox`. The output is in `.output/firefox-mv3`.
>
> The add-on has no `innerHTML` assignments: Svelte is set to build the DOM node by node (`fragments: "tree"` in `wxt.config.ts`). User text is only ever set as text. QR codes are drawn on the device (the `uqr` package); nothing is fetched. Screenshots and files pasted into the popup are kept in the add-on's own IndexedDB, on the device, and never leave it.

## Data collection

The manifest declares `data_collection_permissions: { required: ["none"] }`, so AMO shows that no data is collected.

## Images

- **Icon:** taken from the add-on itself
- **Screenshots** (1280 × 800 works best, in this order): [`1-overview`](../screenshots/1-overview.png), [`2-copy-as`](../screenshots/2-copy-as.png), [`3-pages-snippets`](../screenshots/3-pages-snippets.png), [`4-encrypted`](../screenshots/4-encrypted.png), [`5-everywhere`](../screenshots/5-everywhere.png)

AMO has no promo tiles and no video field; the trailer can go in the description as a link if wanted: https://to.ouss.es/clave/trailer.

## Other links

- **Homepage:** https://clave.ouss.es
- **Contributions URL** (adds a "Support this developer" button): https://paypal.me/OussamaEssamadi. AMO only takes a few sites here, PayPal among them, so it gets the PayPal link itself rather than the short `https://to.ouss.es/tip`, which leads to the same page.
