# Privacy Policy

_Last updated: December 2, 2026_

Clave does not collect, send or sell any data. It has no servers, no analytics and no accounts.

## What is stored, and where

Your clips are stored with your browser's extension storage:

- **Browser sync storage** (`storage.sync`), which your browser syncs between your devices through your browser account (Google, Microsoft or Mozilla), if you have sync turned on. That sync is run by your browser and covered by its privacy policy, not by Clave.
- **Local extension storage** (`storage.local`), which stays on your device. It holds clips kept on this device (because they are too large for sync, or sync is full or off) and changes waiting to be synced.
- **Session storage** (`storage.session`), cleared when the browser closes. It holds a count of recent writes to sync, to stay within the browser's limits, and, for 15 minutes after you enter your PIN, the fact that sensitive clips are unlocked, with the key that opens them. The session area lives in the browser's memory only: it is never written to disk.

Your settings are synced like your clips. If you set a PIN, Clave never stores the PIN itself, only a salted PBKDF2-SHA-256 hash of it. Clips marked as sensitive are hidden on screen and need the PIN to be shown, copied or edited, and they are encrypted: their content is stored and synced only sealed (ECDH P-256 and AES-256-GCM), and the key that opens it is itself sealed with a key drawn from your PIN, so neither the browser's storage nor its sync servers hold it in a readable form. Other clips are stored as they are. Removing the PIN decrypts the sensitive clips back; resetting a forgotten PIN deletes them, as nothing could open them again.

Exports are files saved on your device, and never include your PIN. Imports are read on your device. Neither is sent anywhere.

Uninstalling the extension removes its storage from that browser. What happens to synced copies is up to your browser's sync.

## Permissions

- **Storage**: to save your clips, as described above.
- **Alarms**: to finish saving changes to sync shortly after the popup closes.
- **Context menus**: to add *Save as Clip* to the menu shown on selected text and in fields. Clave reads the selected text only when you pick that item, and only to save it as a clip.
- **Active tab and scripting**: when you pick *Save as Clip* in a field, Clave reads that one field (the part selected, or all of it) in the page you're on, once, to save it. A password field's text is saved as a sensitive clip. The browser lends Clave the page only for that click: it can't read pages otherwise.

## Contact

Questions about this policy: [open an issue](https://github.com/eoussama/clave/issues).
