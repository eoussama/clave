# Branding

Store images for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons (AMO). The text that goes with them is in [docs/store-listing.md](../docs/store-listing.md).

They're drawn from the logo (`src/assets/icon.png`) and the screenshots in [showcase/](../showcase/showcase.md), in Clave's colors (teal, cream and navy) and font (Open Sans). Every popup in them is a real capture of the built extension; the one drawn part is the browser's own right-click menu in screenshot 3, which no screenshot of the extension can show. To make them again, run `pnpm showcase` if the popup changed, then `pnpm branding`. Both are written in code ([`branding.spec.ts`](./branding.spec.ts) and [`showcase.spec.ts`](../showcase/showcase.spec.ts)), so the images always match the extension as it is.

## What goes where

| File | Size | Chrome | Edge | Firefox |
| --- | --- | --- | --- | --- |
| `icons/icon-128.png` | 128 × 128 | Store icon | – | Listing icon, if asked |
| `icons/icon-300.png` | 300 × 300 | – | Extension logo | – |
| `icons/icon-512.png` | 512 × 512 | – | – | – (for the README, social posts and anywhere else) |
| `screenshots/1-overview.png` | 1280 × 800 | Screenshot 1 | Screenshot 1 | Screenshot 1 |
| `screenshots/2-copy-as.png` | 1280 × 800 | Screenshot 2 | Screenshot 2 | Screenshot 2 |
| `screenshots/3-pages-snippets.png` | 1280 × 800 | Screenshot 3 | Screenshot 3 | Screenshot 3 |
| `screenshots/4-encrypted.png` | 1280 × 800 | Screenshot 4 | Screenshot 4 | Screenshot 4 |
| `screenshots/5-everywhere.png` | 1280 × 800 | Screenshot 5 | Screenshot 5 | Screenshot 5 |
| `promo/promo-small-440x280.png` | 440 × 280 | Small promo tile | Small promotional tile | – |
| `promo/promo-marquee-1400x560.png` | 1400 × 560 | Marquee promo tile | Large promotional tile | – |

`pnpm branding` also makes the website's link preview, [`site/public/og.png`](../site/public/og.png) (1280 × 720), shown when the site is shared, and its tab and home screen icons (`site/public/favicon.png`, `site/public/apple-touch-icon.png`).

## Trailer

The trailer and its YouTube thumbnail are in [`video/`](./video/README.md), which says how they're made and where they go. The website plays `video/trailer.mp4` once it's there, with `video/poster.jpg` (or else `video/thumbnail.png`) as its poster, and from YouTube once its ID is set in `site/src/links.ts`.

## Store rules these follow

- **Chrome**: a 128 × 128 icon with 96 × 96 of art and a transparent border; 1 to 5 screenshots at 1280 × 800; a 440 × 280 small promo tile (without one, the extension is listed after those that have one); and a 1400 × 560 marquee, needed to be featured. See [Supplying images](https://developer.chrome.com/docs/webstore/images).
- **Edge**: a square logo, 300 × 300 recommended; up to 6 screenshots at 1280 × 800 or 640 × 480; and optional 440 × 280 and 1400 × 560 (PNG) promotional tiles. See [Publish a Microsoft Edge extension](https://learn.microsoft.com/microsoft-edge/extensions/publish/publish-extension).
- **Firefox**: the icon comes from the add-on itself; screenshots work best at 1280 × 800, and AMO has no promo tiles.
