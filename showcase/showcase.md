# Clave showcase

A tour of what Clave does, with screenshots from the Chrome build, each in light and dark, and a few in French and Arabic. The popup is 380 × 520 pixels, the same size as in the browser; the screenshots have twice the pixels.

- [Your clips](#your-clips)
- [A clip's menu](#a-clips-menu)
- [Your order](#your-order)
- [A clip in full](#a-clip-in-full)
- [QR code](#qr-code)
- [Snippets](#snippets)
- [Selecting and undo](#selecting-and-undo)
- [Sensitive clips and the PIN](#sensitive-clips-and-the-pin)
- [Settings](#settings)
- [Languages](#languages)

## Your clips

Click the toolbar icon, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>. Pinned clips stay on top, then the rest in the order you picked. Each row shows its title, tags, age and a tile for what it holds: a snippet, a color (as a swatch), an address, a link, code, a password, an email address or a number. Sensitive clips show dots instead of their content. A click on a clip copies it.

<p align="center">
  <img src="./home-light.png" width="300" alt="Clave's popup with a pinned snippet and color, then an address, a link, some code and a hidden Wi-Fi password">
  <img src="./home-dark.png" width="300" alt="The same clips in the dark scheme">
</p>

## A clip's menu

Right-click a clip, or press the menu key (<kbd>Shift</kbd>+<kbd>F10</kbd>), for everything else: copy it, copy it as trimmed, one line, UPPERCASE, lowercase, Title Case or pretty JSON (only the forms that change it are offered), open, edit, pin to the top, keep on this device, show its QR code, select, delete.

<p align="center">
  <img src="./menu-light.png" width="300" alt="A clip's menu, with Copy as open on One line, UPPERCASE, lowercase and Title Case">
  <img src="./menu-dark.png" width="300" alt="The same menu in the dark scheme">
</p>

## Your order

The button beside the search orders the list: newest first, oldest first, recently used, most used, by title, or your own order. Drag a clip by its tile, or press <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>, to put it where you want.

<p align="center">
  <img src="./sort-light.png" width="300" alt="The Order menu: Newest first, Oldest first, Recently used, Most used, By title and My order">
  <img src="./sort-dark.png" width="300" alt="The same menu in the dark scheme">
</p>

## A clip in full

A clip's open button (or <kbd>O</kbd>) shows it in full, growing out of its row: its title, all of its content, its tags, where it's kept and when it was saved, with a button to copy it. <kbd>E</kbd> edits it.

<p align="center">
  <img src="./detail-light.png" width="300" alt="A code clip in full, with its tag, “Synced across your devices” and when it was saved">
  <img src="./detail-dark.png" width="300" alt="The same clip in the dark scheme">
</p>

## QR code

**Show QR code** in a clip's menu draws it on the device, to scan it onto a phone.

<p align="center">
  <img src="./qr-light.png" width="300" alt="A link shown as a QR code, with “Scan it with your phone's camera to get the clip there”">
  <img src="./qr-dark.png" width="300" alt="The same QR code in the dark scheme">
</p>

## Snippets

A clip with `{date}`, `{time}` or `{datetime}` fills in the moment it's copied, and each `{?Name}` field is asked for first, with a preview of what gets copied. *Paste a Clip*, in a page field's right-click menu, fills snippets in the same way.

<p align="center">
  <img src="./snippet-light.png" width="300" alt="The Fill In form for a status update: the name Ada typed in, and the message with today's date">
  <img src="./snippet-dark.png" width="300" alt="The same form in the dark scheme">
</p>

## Selecting and undo

**Select**, in a clip's menu (or <kbd>Ctrl</kbd>+click), picks clips to copy, pin, export or delete together. A delete can be undone for a few seconds.

<p align="center">
  <img src="./select-light.png" width="300" alt="Three clips picked, with the toolbar to copy, pin, export or delete them">
  <img src="./undo-light.png" width="300" alt="“Clip deleted” with an Undo button">
</p>

## Sensitive clips and the PIN

With a PIN set in the settings, sensitive clips are encrypted, and a sensitive clip asks for the PIN before it's shown, copied or edited. Once entered, it holds for 15 minutes.

<p align="center">
  <img src="./pin-light.png" width="300" alt="Clave asking for the PIN before copying a sensitive clip">
  <img src="./pin-dark.png" width="300" alt="The same prompt in the dark scheme">
</p>

## Settings

The gear in the header opens the settings: the color scheme, how long clips are kept (with a separate choice for sensitive ones), how much of the sync space is used, backups to export and import, and the PIN that sensitive clips are encrypted with.

<p align="center">
  <img src="./settings-light.png" width="300" alt="The settings: appearance, how long clips are kept, and the sync space used">
  <img src="./settings-pin-light.png" width="300" alt="Further down: backups, and the PIN that encrypts sensitive clips">
</p>
<p align="center">
  <img src="./settings-dark.png" width="300" alt="The settings in the dark scheme">
  <img src="./settings-pin-dark.png" width="300" alt="The PIN settings in the dark scheme">
</p>

## Languages

Clave follows the browser's language: English, French, Spanish, German, Italian, Brazilian Portuguese and Arabic, right to left.

<p align="center">
  <img src="./home-fr.png" width="300" alt="Clave's popup in French">
  <img src="./menu-fr.png" width="300" alt="A clip's menu in French, with Copier en open">
</p>
<p align="center">
  <img src="./home-ar.png" width="300" alt="Clave's popup in Arabic, right to left, in the dark scheme">
  <img src="./menu-ar.png" width="300" alt="A clip's menu in Arabic, right to left, with its forms open to the left">
</p>

---

The screenshots are generated by `pnpm showcase`, which builds the extension, fills it with sample clips and saves the images in this folder, from [`showcase.spec.ts`](./showcase.spec.ts). The popup's clock is set to December 3, 2026, 10 AM, so the shots come out the same whenever they're taken.
