# Store listings

What to paste in each store's dashboard for Clave 0.1.0, with the images from [`branding/`](../README.md).

| File | For |
| --- | --- |
| [description.md](./description.md) | The name, summary, description and release notes, the same for all three stores |
| [chrome-web-store.md](./chrome-web-store.md) | The Chrome Web Store: listing, permission justifications, privacy practices |
| [edge-add-ons.md](./edge-add-ons.md) | Microsoft Edge Add-ons: properties, listing, search terms, certification notes |
| [firefox-add-ons.md](./firefox-add-ons.md) | Firefox Add-ons (AMO): listing, sources, reviewer notes |

The zips to upload are attached to the [v0.1.0 GitHub release](https://github.com/eoussama/clave/releases/tag/v0.1.0): `chrome` for Chrome, `edge` for Edge, and `firefox` plus `sources` for Firefox.

## Links

Everything points to short links, which the redirector counts; a store page that changes is updated there alone.

| Link | Leads to |
| --- | --- |
| https://to.ouss.es/clave/chrome | the Chrome Web Store listing |
| https://to.ouss.es/clave/edge | the Microsoft Edge Add-ons listing |
| https://to.ouss.es/clave/firefox | the Firefox Add-ons listing |
| https://to.ouss.es/clave/source | the GitHub repository |
| https://to.ouss.es/clave/support | the GitHub issues |
| https://to.ouss.es/clave/trailer | the trailer, https://youtu.be/L8-oB8Kwr1s |
| https://to.ouss.es/tip | the tip page, https://paypal.me/OussamaEssamadi |

The website's install buttons and its structured data take the store links from [`site/stores.json`](../../site/stores.json). A store left as `""` there sends its buttons to the GitHub release instead. One set to `"soon"` shows as coming soon, with no button, and is left out of the structured data. Chrome is set that way until the Chrome Web Store lets the account publish another extension; then put `https://to.ouss.es/clave/chrome` back.
