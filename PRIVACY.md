# Privacy Policy

_Last updated: December 2, 2026_

Clave does not collect, send or sell any data. It has no servers, no analytics and no accounts.

## What is stored, and where

Your clips are stored with your browser's extension storage:

- **Browser sync storage** (`storage.sync`), which your browser syncs between your devices through your browser account (Google, Microsoft or Mozilla), if you have sync turned on. That sync is run by your browser and covered by its privacy policy, not by Clave.
- **Local extension storage** (`storage.local`), which stays on your device. It holds clips kept on this device (because they are too large for sync, or sync is full or off) and changes waiting to be synced.
- **Session storage** (`storage.session`), cleared when the browser closes. It holds a count of recent writes to sync, to stay within the browser's limits, and, for 15 minutes after you enter your PIN, the fact that sensitive clips are unlocked.

Your settings are synced like your clips. If you set a PIN, Clave never stores the PIN itself, only a salted PBKDF2-SHA-256 hash of it. Clips marked as sensitive are hidden on screen and need the PIN to be shown, copied or edited, but they are stored like any other clip: the PIN keeps them from prying eyes, not from someone with access to your browser's storage.

Exports are files saved on your device, and never include your PIN. Imports are read on your device. Neither is sent anywhere.

Uninstalling the extension removes its storage from that browser. What happens to synced copies is up to your browser's sync.

## Permissions

- **Storage**: to save your clips, as described above.
- **Alarms**: to finish saving changes to sync shortly after the popup closes.
- **Context menus**: to add *Save as Clip* to the menu shown on selected text and in fields. Clave reads the selected text only when you pick that item, and only to save it as a clip.
- **Active tab and scripting**: when you pick *Save as Clip* in a field, Clave reads that one field (the part selected, or all of it) in the page you're on, once, to save it. A password field's text is saved as a sensitive clip. The browser lends Clave the page only for that click: it can't read pages otherwise.

## Contact

Questions about this policy: [open an issue](https://github.com/eoussama/clave/issues).
