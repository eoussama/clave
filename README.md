<p align="center">
  <img width="100" src="./src/assets/icon.png" alt="Clave logo">
</p>

<h1 align="center">Clave</h1>
<p align="center">The only clipboard manager that matters.</p>

<p align="center">
    <a href="https://github.com/eoussama/clave/actions/workflows/ci.yml" target="_blank"><img src="https://github.com/eoussama/clave/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
    <a href="https://github.com/eoussama/clave/releases" target="_blank"><img src="https://img.shields.io/github/v/tag/eoussama/clave" alt="Latest tag" /></a>
    <a href="https://github.com/eoussama/clave/blob/main/LICENSE" target="_blank"><img src="https://img.shields.io/github/license/eoussama/clave" alt="License" /></a>
    <img src="https://img.shields.io/github/languages/code-size/eoussama/clave" alt="Code size" />
</p>

## Description

Clave is a browser extension that keeps the things you copy at hand: save a piece of text once, find it again in a second, and copy it back with a click. Open it from the toolbar or with <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> (change it in `chrome://extensions/shortcuts`, `edge://extensions/shortcuts`, or in Firefox under *Add-ons and themes* → ⚙ → *Manage Extension Shortcuts*).

- Save clips with an optional title and tags, and edit them later. Press <kbd>Ctrl</kbd>+<kbd>V</kbd> in the popup to save what you copied, or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> to save it right away, without the dialog. Saving the same text again brings its clip back to the top rather than adding a twin.
- Screenshots and files: press <kbd>Ctrl</kbd>+<kbd>V</kbd> in the popup with a screenshot, an image or files on the clipboard to keep them as clips, up to 25 MB each. They stay on the device (never synced, nor in backups). An image is copied back as an image; any other file is downloaded, since a page can't put a file on the clipboard.
- A click on a clip copies it. Its menu (right-click, or the keyboard's menu key) does the rest: open, edit, pin to the top, copy as trimmed, one line, UPPERCASE, lowercase, Title Case or pretty JSON, show as a QR code, keep on the device, select, delete.
- Newest first, or oldest first, recently used, most used, by title, or in your own order: drag clips, or move them with <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>. Pinned clips stay on top.
- Select several clips to copy, pin, export or delete them together. A delete can be undone for a few seconds.
- Search them by title, tag or content.
- Clips are tagged with what they hold: an email address, a link, a color (shown as a swatch), code (shown in a monospace font), a number, a password or a snippet. A new clip written in the popup is also marked sensitive while it holds a password, unless you set the switch yourself.
- Snippets fill themselves in as they're copied: `{date}`, `{time}` and `{datetime}` become the moment, and each `{?Name}` field is asked for.
- Save text selected on any page, or what a field holds, from its right-click menu (*Save as Clip*); a password field's clip is saved as sensitive, and the toolbar icon shows *+1* once it's saved. *Paste a Clip*, in a field's right-click menu, puts one of your clips (the pinned, then the newest) right in it, snippets filled in. Neither is on Firefox for Android, which has no such menu.
- Type <kbd>clave</kbd> and a space in the address bar to search your clips there, and pick one to open Clave on it.
- Show a clip as a QR code, drawn on the device, to scan it onto a phone.
- Mark a clip as sensitive to keep its content out of sight, and set a PIN in the settings so it takes the PIN to show, copy or edit one. Sensitive clips are then encrypted, in storage and in sync, with a key only the PIN opens. The PIN is never stored, only a slow salted hash of it, and it stays unlocked for 15 minutes once entered. Sensitive clips are never offered to pages, and the address bar shows their title only.
- Clips you haven't changed for a while can go on their own, after a day, a week, 30 days, 90 days or a year, with a separate choice for sensitive clips. Pinned clips always stay.
- Export every text clip to a JSON file from the settings (sensitive clips only once the PIN is given), and import it back, here or in another browser, adding to the clips there or replacing them. Swift TODO backups import too, each to-do as a clip with its hashtags as tags.
- Light and dark, following the system or as picked in the settings.
- In English, French, Spanish, German, Italian, Brazilian Portuguese and Arabic (right to left), following the browser's language, or the one picked in the settings.
- Fully usable from the keyboard (press <kbd>?</kbd> in the popup for the shortcuts) and with screen readers, with text at WCAG AA contrast in both schemes.
- Synced across your devices through your browser account (Chrome to Chrome, Firefox to Firefox), as you go or on demand from the sync button, with no sign-up and no server of ours.
- No limit on the number of clips. Browser sync holds about 100 KB; past that, and for clips too large to sync, clips are kept on the device and marked so. You can also keep any clip on the device, and the settings show how much of the sync space is used. When sync isn't available, everything is kept on the device.

Works in **Chrome**, **Edge** and **Firefox** (140 or later). Clave collects no data; see the [privacy policy](PRIVACY.md). More at [clave.ouss.es](https://clave.ouss.es).

## Installation

Download the zip for your browser from the [latest release](https://github.com/eoussama/clave/releases) and load it:

- **Chrome / Edge**: unzip it, open `chrome://extensions` (or `edge://extensions`), turn on *Developer mode*, then click *Load unpacked* and pick the unzipped folder.
- **Firefox**: open `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on…* and pick the zip.

## Development

Requires Node.js 24 or later and pnpm 12.

```bash
git clone https://github.com/eoussama/clave.git
cd clave
pnpm install
pnpm dev            # Chrome, with hot reload
pnpm dev:edge       # Edge
pnpm dev:firefox    # Firefox
```

### Scripts

- `pnpm check` – Run every check: dependency audit, lint, type check, unit tests with 100% coverage required, builds for all browsers, Mozilla's add-on linter, the end-to-end tests and the Storybook build
- `pnpm build` / `build:edge` / `build:firefox` / `build:all` – Build the extension into `.output/`
- `pnpm zip` / `zip:edge` / `zip:firefox` / `zip:all` – Build and package store-ready zips
- `pnpm lint` – Lint the codebase with [@eoussama/dx](https://github.com/eoussama/dx)
- `pnpm fix` – Lint and auto-fix issues
- `pnpm lint:firefox` – Run Mozilla's add-on linter on the Firefox build
- `pnpm typecheck` – Type check the codebase, Svelte components included
- `pnpm test` – Run the unit tests (`test:watch` to rerun them on changes, `test:coverage` for a coverage report)
- `pnpm test:mutation` – Run the mutation tests with [Stryker](https://stryker-mutator.io) on the logic in `src/lib`, with a report in `reports/mutation/` (slow, so left out of `check`)
- `pnpm test:e2e` – Build the Chrome extension and run the end-to-end tests on it in Chromium (run `pnpm exec playwright install chromium` once first)
- `pnpm storybook` – Browse every component in [Storybook](https://storybook.js.org) at `http://localhost:6006`; `storybook:build` builds it into `storybook-static/`

### Releasing

1. Update `version` in `package.json`.
2. Commit, then tag and push: `git tag v0.1.0 && git push origin main v0.1.0`.
3. The [release workflow](.github/workflows/release.yml) runs every check, builds the Chrome, Edge and Firefox zips (plus the sources zip Firefox reviewers ask for) in a job that can only read the repository, then a separate job, the only one allowed to write, publishes them in a GitHub release.
4. Upload the zips to the stores.

### Stack

[WXT](https://wxt.dev), [Svelte 5](https://svelte.dev), [Sass](https://sass-lang.com), [@eoussama/core](https://github.com/eoussama/core), [Storybook](https://storybook.js.org), [Vitest](https://vitest.dev) and [Playwright](https://playwright.dev).

## Contributing

Contributions are welcome. Please read the [contributing guidelines](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md) first, and report security issues as described in the [security policy](SECURITY.md).

## License

This project is licensed under the Apache License 2.0 - see the [LICENSE](LICENSE) file for details.
