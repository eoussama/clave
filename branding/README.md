# Branding

Store images for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons (AMO). The text that goes with them, store by store, is in [listings/](./listings/README.md).

They're drawn from the logo (`src/assets/icon.png`) and the popup captures in [showcase/](../showcase/showcase.md), in Clave's colors (teal, cream and navy) and font (Open Sans). Every popup in them is a real capture of the built extension; the one drawn part is the browser's own right-click menu in screenshot 3, which no screenshot of the extension can show.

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

The website's link preview, [`site/public/og.png`](../site/public/og.png) (1280 × 720), shown when the site is shared, and its tab and home screen icons (`site/public/favicon.png`, `site/public/apple-touch-icon.png`) are made the same way.

## Trailer

| File | Size | Use |
| --- | --- | --- |
| `video/trailer.mp4` | 1920 × 1080, 60 fps, 44 s, H.264 + AAC | For YouTube, then the Chrome and Edge listings (both take a YouTube link), the README and the website. |
| `video/poster.jpg` | 1920 × 1080 | The website's poster for the video: the popup, a clip just copied. |
| `video/thumbnail.png` | 1280 × 720 | The YouTube thumbnail: the logo and "Clave remembers." |

The website plays `video/trailer.mp4`, with `video/poster.jpg` (or else `video/thumbnail.png`) as its poster, and from YouTube once its ID is set in `site/src/links.ts`. Its music, "Elevate Inspirate" by Bryan Teoh ([FreePD](https://freepd.com)), and its sound effects ([SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit)) are both CC0: free for any use, with no credit needed.

## Store rules these follow

- **Chrome**: a 128 × 128 icon with 96 × 96 of art and a transparent border; 1 to 5 screenshots at 1280 × 800; a 440 × 280 small promo tile (without one, the extension is listed after those that have one); and a 1400 × 560 marquee, needed to be featured. See [Supplying images](https://developer.chrome.com/docs/webstore/images).
- **Edge**: a square logo, 300 × 300 recommended; up to 6 screenshots at 1280 × 800 or 640 × 480; and optional 440 × 280 and 1400 × 560 (PNG) promotional tiles. See [Publish a Microsoft Edge extension](https://learn.microsoft.com/microsoft-edge/extensions/publish/publish-extension).
- **Firefox**: the icon comes from the add-on itself; screenshots work best at 1280 × 800, and AMO has no promo tiles.
