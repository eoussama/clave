# Privacy Policy

_Last updated: December 3, 2026_

Clave does not collect, send or sell any data. It has no servers, no analytics and no accounts.

## What is stored, and where

Your clips are stored with your browser's extension storage:

- **Browser sync storage** (`storage.sync`), which your browser syncs between your devices through your browser account (Google, Microsoft or Mozilla), if you have sync turned on. That sync is run by your browser and covered by its privacy policy, not by Clave.
- **Local extension storage** (`storage.local`), which stays on your device. It holds clips kept on this device (because they are too large for sync, or sync is full or off), changes waiting to be synced, and when and how often each clip was copied on this device, for the recently used and most used orders. That use is never synced.
- **The extension's own database** (IndexedDB), which stays on your device. It holds the files and screenshots you paste into Clave. They are never synced, never included in a backup, and a small picture of each image is kept in local extension storage, for the list. When you delete one, its file is removed within the hour (the delay lets you undo the delete).
- **Session storage** (`storage.session`), cleared when the browser closes. It holds a count of recent writes to sync, to stay within the browser's limits, and, for 15 minutes after you enter your PIN, the fact that sensitive clips are unlocked, with the key that opens them. The session area lives in the browser's memory only: it is never written to disk.

Your settings are synced like your clips. If you set a PIN, Clave never stores the PIN itself, only a salted PBKDF2-SHA-256 hash of it. Clips marked as sensitive are hidden on screen and need the PIN to be shown, copied or edited, and they are encrypted: their content is stored and synced only sealed (ECDH P-256 and AES-256-GCM), and the key that opens it is itself sealed with a key drawn from your PIN, so neither the browser's storage nor its sync servers hold it in a readable form. (A sensitive clip saved on a device before a new PIN has synced to it is sealed the next time the PIN is entered there.) Other clips are stored as they are. Removing the PIN decrypts the sensitive clips back; resetting a forgotten PIN deletes them, as nothing could open them again.

Exports are files saved on your device, and never include your PIN. Imports are read on your device. Neither is sent anywhere.

Uninstalling the extension removes its storage from that browser. What happens to synced copies is up to your browser's sync.

## Permissions

- **Storage**: to save your clips, as described above.
- **Unlimited storage** (Chrome and Edge only): so the files and screenshots kept in the extension's database aren't cleared when the disk runs low. It lets Clave store more on your device; it gives no access to anything else. Firefox keeps an extension's data without it.
- **Alarms**: to finish saving changes to sync shortly after the popup closes, and, once an hour, to delete the clips past how long you chose to keep them.
- **Context menus**: to add *Save as Clip* to the menu shown on selected text and in fields, and *Paste a Clip* to the one shown in fields. Clave reads the selected text only when you pick *Save as Clip*, and only to save it as a clip. *Paste a Clip* lists the titles (or the start) of up to ten of your clips, never sensitive ones; the browser keeps that menu on your device.
- **Active tab and scripting**: when you pick *Save as Clip* in a field, Clave reads that one field (the part selected, or all of it) in the page you're on, once, to save it. A password field's text is saved as a sensitive clip. When you pick a clip under *Paste a Clip*, Clave puts it in the field you clicked in, asking for a snippet's fields with the page's own prompt; nothing is read from the page. The browser lends Clave the page only for that click: it can't read pages otherwise.
- **Address bar keyword** (`omnibox`): typing *clave* and a space in the address bar searches your clips there, on your device. What you type after the keyword goes to Clave only, not to a search engine, and a sensitive clip's content is never shown.

## Contact

Questions about this policy: [open an issue](https://github.com/eoussama/clave/issues).
