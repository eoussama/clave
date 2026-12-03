import type { TIconName } from "./icons";



// Everything the home page says about Clave, in one place.
//
// Lines marked "NEW" market features added to Clave in December 2026: check
// each one shipped (and still works as described) before publishing.

export type TKind = "link" | "email" | "number" | "password" | "text";

export type TStory = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  points: ReadonlyArray<string>;
  /** The showcase scene shown with it (see shots.ts). */
  shot: "home" | "search" | "create" | "detail" | "pin" | "settings" | "shortcuts";
  alt: string;
};

export type TExtra = {
  icon: TIconName;
  kind: TKind;
  title: string;
  body: string;
};

export type TQuestion = {
  question: string;
  /** May hold the HTML of a link or a key; written here, never from outside. */
  answer: string;
};

/** The main features, each with a screenshot, alternating sides. */
export const STORIES: ReadonlyArray<TStory> = [
  {
    id: "save",
    eyebrow: "Save",
    title: "Save it once. It's there when you need it.",
    body: "Press <kbd>Ctrl</kbd>+<kbd>V</kbd> in the popup to keep what you just copied, or write a clip with a title and tags. On any page, right-click selected text or a field and pick <b>Save as Clip</b>; a password field's clip is saved as sensitive.",
    points: [
      "Ctrl+V in the popup saves what you copied",
      "Save as Clip from any page's right-click menu",
      // NEW
      "Snippets with placeholders: today's date, fill-in fields",
      // NEW
      "No duplicates: the same text is kept once",
    ],
    shot: "create",
    alt: "Clave's Create Clip form, with a title, a link as its content, and the tag it was given",
  },
  {
    id: "find",
    eyebrow: "Find",
    title: "Find any clip in a keystroke.",
    body: "Press <kbd>/</kbd> and type: titles, tags and content are searched as you go. Links, emails, numbers and passwords are tagged as they're saved, so you can tell them apart at a glance. Click a clip to copy it back.",
    points: [
      "Instant search across titles, tags and content",
      "Links, emails, numbers and passwords tagged for you",
      // NEW
      "Smart previews of links, colors and code",
      // NEW
      "Search from the address bar: type clave, then a space",
    ],
    shot: "search",
    alt: "Clave's popup searching for “dev”, showing the two clips tagged dev",
  },
  {
    // NEW: the whole story.
    id: "organize",
    eyebrow: "Organize",
    title: "Your clips, in your order.",
    body: "Pin the clips you reach for to the top. Sort by newest, most used or recently used, or drag them where you want them. Right-click a clip for everything it can do, select several at once, and undo a delete you didn't mean.",
    points: [
      "Pin to the top, sort, or drag and drop",
      "A right-click menu on every clip",
      "Select several clips at once",
      "Undo after a delete",
    ],
    shot: "home",
    alt: "Clave's popup with seven clips: a link, an email address, a hidden password, a card number, a reply template, a command and an address",
  },
  {
    id: "secure",
    eyebrow: "Protect",
    title: "Secrets stay secret.",
    body: "Mark a clip as sensitive and it stays out of sight, behind a PIN of your own. Clave never stores the PIN itself, only a slow salted hash of it, and the clip is encrypted with it. Enter it once, and sensitive clips stay unlocked for 15 minutes.",
    points: [
      "Hidden on screen, shown only with your PIN",
      // NEW
      "Encrypted with your PIN, not just hidden",
      "The PIN is never stored, only a PBKDF2 hash",
      "Locks again after 15 minutes",
    ],
    shot: "pin",
    alt: "Clave asking for the PIN before a sensitive clip is copied",
  },
  {
    id: "sync",
    eyebrow: "Sync",
    title: "On all your devices. Nowhere else.",
    body: "Clips sync through your browser's own account, the one you're already signed in to. There's no sign-up, no server of ours and no tracking. A clip too big for sync, or meant for one device, stays on the device, and backups are a click away.",
    points: [
      "Synced by your browser, across your devices",
      "Keep any clip on this device only",
      "JSON backups to export and import (Swift TODO's too)",
      "Works on Firefox and Edge for Android",
    ],
    shot: "settings",
    alt: "Clave's settings: appearance, how much of the sync space is used, backups and the PIN",
  },
];

/** The smaller things, in a grid. */
export const EXTRAS: ReadonlyArray<TExtra> = [
  // NEW
  { icon: "subject", kind: "text", title: "Copy, transformed", body: "Copy a clip in UPPERCASE, lowercase, trimmed, or as JSON." },
  // NEW
  { icon: "qrCode", kind: "email", title: "To your phone", body: "Show a clip as a QR code and scan it, no cable or account needed." },
  // NEW
  { icon: "contentPaste", kind: "link", title: "Paste anywhere", body: "Paste a clip into any page's field from its right-click menu." },
  // NEW
  { icon: "schedule", kind: "password", title: "Clips that expire", body: "Let the clips you only need for a while delete themselves." },
  { icon: "keyboard", kind: "link", title: "Keyboard first", body: "Every action has a key, and <kbd>?</kbd> lists them all." },
  { icon: "darkMode", kind: "email", title: "Light and dark", body: "Follows your system, or the scheme you pick." },
  // NEW
  { icon: "translate", kind: "number", title: "In your language", body: "The popup follows your browser's language." },
  { icon: "smartphone", kind: "number", title: "On Android too", body: "Runs in Firefox and Edge for Android, filling the screen." },
  { icon: "visibilityOff", kind: "text", title: "Calm motion", body: "Animations stop when your system asks for less motion." },
];

/** What the popup's keys do. */
export const SHORTCUTS: ReadonlyArray<{ keys: ReadonlyArray<string>; does: string }> = [
  { keys: ["N"], does: "Save a new clip" },
  { keys: ["Ctrl", "V"], does: "Save what you copied" },
  { keys: ["/"], does: "Search" },
  { keys: ["↑", "↓"], does: "Move between clips" },
  { keys: ["C"], does: "Copy" },
  { keys: ["O"], does: "Open" },
  { keys: ["E"], does: "Edit" },
  { keys: ["Ctrl", "Enter"], does: "Save the clip being written" },
  { keys: ["Alt", "Shift", "C"], does: "Open Clave from any page" },
];

/** The privacy promises, short. */
export const PROMISES: ReadonlyArray<{ icon: TIconName; title: string; body: string }> = [
  { icon: "cloudDone", title: "No account, no server", body: "Your clips live in your browser's storage, synced by your browser. Clave has nowhere else to put them." },
  { icon: "shield", title: "Nothing collected", body: "No analytics, no tracking, no ads. Clave sends nothing, to anyone." },
  { icon: "lock", title: "Your PIN stays yours", body: "Only a salted hash of it is kept, and sensitive clips are encrypted with it." },
  { icon: "mouse", title: "Reads only when asked", body: "A page only when you pick Save as Clip, your clipboard only when you paste into Clave." },
];

/** The questions, answered. */
export const QUESTIONS: ReadonlyArray<TQuestion> = [
  {
    question: "Is Clave free?",
    answer: "Yes. Clave is free and open source, with no ads, no paid tier and no account. If it saves you time, you can <a href=\"https://to.ouss.es/tip\" target=\"_blank\" rel=\"noopener noreferrer\">leave a tip</a>.",
  },
  {
    question: "Does Clave watch my clipboard?",
    answer: "No. Clave never reads your clipboard in the background. It saves what you copied when you press <kbd>Ctrl</kbd>+<kbd>V</kbd> in its popup, and a page's text when you pick <b>Save as Clip</b>.",
  },
  {
    question: "Where are my clips stored?",
    answer: "In your browser's extension storage. With sync on, your browser carries them to your other devices through your account (Google, Microsoft or Mozilla). Clave has no server and never sees them.",
  },
  {
    question: "Can I move my clips between Chrome and Firefox?",
    answer: "Browser sync stays within one browser, so export a backup from Clave's settings and import it in the other. Backups are plain JSON files.",
  },
  {
    question: "What if my clips don't fit in sync?",
    answer: "Browser sync holds about 100 KB. Past that, and for clips too big to sync, clips are kept on the device and marked so, and the settings show how much of the sync space is used.",
  },
  {
    question: "How safe are sensitive clips?",
    answer: "They're hidden on screen and need your PIN to be shown, copied or edited, and they're encrypted with it. The PIN is never stored, only a slow salted hash of it (PBKDF2-SHA-256). After 15 minutes, they lock again.",
  },
  {
    question: "What if I forget my PIN?",
    answer: "Reset it from the settings. The sensitive clips are locked with it, so resetting it deletes them, on every device; every other clip stays.",
  },
  {
    question: "Does it work on my phone?",
    answer: "On Android, in Firefox and in Edge, where the popup fills the screen. Saving from a page's right-click menu needs a computer.",
  },
  {
    question: "Can I bring my Swift TODO list?",
    answer: "Yes: import its backup from Clave's settings. Each to-do becomes a clip, and its hashtags become tags.",
  },
  {
    question: "How do I open Clave quickly?",
    answer: "Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> on any page; you can change it in your browser's extension shortcuts. In the popup, <kbd>?</kbd> shows every shortcut.",
  },
];
