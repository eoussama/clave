import type { TIconName } from "./icons";
import type { SHOTS } from "./shots";

import { TIP } from "./links";



// Everything the home page says about Clave, in one place. README.md's
// "Description" is the source of truth for what Clave does.

export type TKind = "link" | "email" | "number" | "password" | "text";

export type TStory = {
  id: string;
  eyebrow: string;
  title: string;
  /** May hold <kbd> and <b>; written here, never from outside. */
  body: string;
  /** May hold <kbd>; written here, never from outside. */
  points: ReadonlyArray<string>;
  /** The showcase scene shown with it (see shots.ts). */
  shot: keyof typeof SHOTS;
  alt: string;
};

export type TExtra = {
  icon: TIconName;
  kind: TKind;
  title: string;
  /** May hold <kbd>; written here, never from outside. */
  body: string;
};

export type TQuestion = {
  question: string;
  /** May hold the HTML of a link, a key or bold text; written here, never from outside. */
  answer: string;
};

/** The languages the popup speaks, each in its own words. */
export const LANGUAGES: ReadonlyArray<{ code: string; name: string; dir?: "rtl" }> = [
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
  { code: "es", name: "Español" },
  { code: "de", name: "Deutsch" },
  { code: "it", name: "Italiano" },
  { code: "pt-BR", name: "Português (Brasil)" },
  { code: "ar", name: "العربية", dir: "rtl" },
];

/** The main features, each with a screenshot, alternating sides. */
export const STORIES: ReadonlyArray<TStory> = [
  {
    id: "copy",
    eyebrow: "Copy",
    title: "One click to copy. Any way you need it.",
    body: "Click a clip and it's on your clipboard. Right-click it, or press the menu key, to copy it trimmed, on one line, in UPPERCASE or lowercase, in Title Case, or as pretty JSON.",
    points: [
      "A click on a clip copies it",
      "Six ways to copy it as something else",
      "Saving the same text again brings it back to the top",
      "<kbd>Ctrl</kbd>+<kbd>V</kbd> in the popup saves what you just copied",
    ],
    shot: "menu",
    alt: "A clip's menu open on an address, with Copy as showing One line, UPPERCASE, lowercase and Title Case",
  },
  {
    id: "organize",
    eyebrow: "Organize",
    title: "Your clips, in your order.",
    body: "Pin the clips you reach for to the top. Sort by newest, oldest, recently used, most used or title, or drag clips where you want them. Select a few to copy, pin, export or delete them at once.",
    points: [
      "Pinned clips always stay on top",
      "Drag to reorder, or press <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>",
      "Work on several clips at once",
      "Deleted the wrong one? Undo puts it back",
    ],
    shot: "sort",
    alt: "Clave's Order menu: newest first, oldest first, recently used, most used, by title and my order",
  },
  {
    id: "snippets",
    eyebrow: "Snippets",
    title: "Snippets that fill themselves in.",
    body: "Write <b>{date}</b>, <b>{time}</b> or <b>{datetime}</b> in a clip and Clave puts in the moment you copy it. Add a field like <b>{?Name}</b> and it asks for it first. Then right-click any field on a page and pick <b>Paste a Clip</b> to drop it right in.",
    points: [
      "Dates and times filled in as you copy",
      "Fill-in fields, asked for in a small form",
      "Paste a Clip puts a clip into any page's field",
      "Save as Clip keeps what you select on any page",
    ],
    shot: "snippet",
    alt: "The Fill In form for a status update snippet: the name Ada typed in, and the message with today's date",
  },
  {
    id: "secure",
    eyebrow: "Protect",
    title: "Secrets stay secret. Really.",
    body: "Mark a clip as sensitive and set a PIN: the clip is encrypted, in storage and in sync, with a key that only your PIN opens. Clave never stores the PIN itself, and once you enter it, sensitive clips stay open for 15 minutes.",
    points: [
      "Encrypted with AES-256-GCM, unlocked by your PIN",
      "The PIN is never stored, only a slow salted hash",
      "Locks itself again after 15 minutes",
      "Never offered to pages, and only titled in the address bar",
    ],
    shot: "pin",
    alt: "Clave asking for the PIN before a sensitive clip is copied",
  },
  {
    id: "sync",
    eyebrow: "Sync",
    title: "On all your devices. Nowhere else.",
    body: "Clips sync through your browser's own account, the one you're already signed in to. There's no sign-up, no server of ours and no tracking. Old clips can tidy themselves away, and backups are a click away.",
    points: [
      "Synced by your browser, across your devices",
      "Auto-delete after a day, a week, a month or a year",
      "Keep any clip on this device only",
      "JSON backups to export and import (Swift TODO's too)",
    ],
    shot: "settings",
    alt: "Clave's settings: the color scheme, how long clips are kept, and how much of the sync space is used",
  },
];

/** The smaller things, in a grid. */
export const EXTRAS: ReadonlyArray<TExtra> = [
  { icon: "qrCode", kind: "email", title: "To your phone", body: "Show a clip as a QR code, drawn on your device, and scan it." },
  { icon: "search", kind: "link", title: "From the address bar", body: "Type <kbd>clave</kbd> and a space to search your clips there." },
  { icon: "label", kind: "number", title: "Knows what it holds", body: "Links, emails, colors, code, numbers, passwords and snippets each get their own tile." },
  { icon: "schedule", kind: "password", title: "Tidies itself", body: "Old clips can go on their own. Pinned ones always stay." },
  { icon: "fileDownload", kind: "text", title: "Backups", body: "Export every text clip to a file, and import it in any browser." },
  { icon: "darkMode", kind: "email", title: "Light and dark", body: "Follows your system, or the scheme you pick." },
  { icon: "smartphone", kind: "number", title: "On Android too", body: "Runs in Firefox and Edge for Android, filling the screen." },
  { icon: "visibilityOff", kind: "text", title: "Easy on the eyes", body: "Text at WCAG AA contrast, and calm when your system asks for less motion." },
  { icon: "image", kind: "link", title: "Screenshots and files", body: "Paste a screenshot or files to keep them too, on this device. Pictures copy back as pictures." },
];

/** What the popup's keys do. */
export const SHORTCUTS: ReadonlyArray<{ keys: ReadonlyArray<string>; does: string }> = [
  { keys: ["N"], does: "Save a new clip" },
  { keys: ["Ctrl", "V"], does: "Save what you copied" },
  { keys: ["Ctrl", "Shift", "V"], does: "Save it right away, no dialog" },
  { keys: ["/"], does: "Search" },
  { keys: ["↑", "↓"], does: "Move between clips" },
  { keys: ["C"], does: "Copy" },
  { keys: ["O"], does: "Open" },
  { keys: ["E"], does: "Edit" },
  { keys: ["Alt", "↑", "↓"], does: "Move a clip in your order" },
  { keys: ["Shift", "F10"], does: "A clip's menu" },
  { keys: ["Ctrl", "Enter"], does: "Save the clip being written" },
  { keys: ["?"], does: "Every shortcut" },
  { keys: ["Alt", "Shift", "C"], does: "Open Clave from any page" },
];

/** The privacy promises, short. */
export const PROMISES: ReadonlyArray<{ icon: TIconName; title: string; body: string }> = [
  { icon: "cloudDone", title: "No account, no server", body: "Your clips live in your browser's storage, synced by your browser. Clave has nowhere else to put them." },
  { icon: "shield", title: "Nothing collected", body: "No analytics, no tracking, no ads. Clave sends nothing, to anyone." },
  { icon: "lock", title: "Encrypted with your PIN", body: "Sensitive clips are stored and synced sealed, with a key only your PIN opens." },
  { icon: "mouse", title: "Reads only when asked", body: "A page only when you pick Save as Clip or Paste a Clip, your clipboard only when you paste into Clave." },
];

/** The questions, answered. */
export const QUESTIONS: ReadonlyArray<TQuestion> = [
  {
    question: "Is Clave free?",
    answer: `Yes. Clave is free and open source, with no ads, no paid tier and no account. If it saves you time, you can <a href="${TIP}" target="_blank" rel="noopener noreferrer">leave a tip</a>, through PayPal.`,
  },
  {
    question: "Does Clave watch my clipboard?",
    answer: "No. Clave never reads your clipboard in the background. It saves what you copied when you press <kbd>Ctrl</kbd>+<kbd>V</kbd> in its popup, and a page's text when you pick <b>Save as Clip</b>.",
  },
  {
    question: "Where are my clips stored?",
    answer: "In your browser's extension storage. With sync on, your browser carries them to your other devices through your account (Google, Microsoft or Mozilla). Screenshots and files stay on the device they were pasted on, in the extension's own database. Clave has no server and never sees any of them.",
  },
  {
    question: "How safe are sensitive clips?",
    answer: "With a PIN set, they're encrypted, in storage and in sync (ECDH P-256 and AES-256-GCM), under a key that only your PIN opens. The PIN is never stored, only a slow salted hash of it (PBKDF2-SHA-256). Once entered, it holds for 15 minutes.",
  },
  {
    question: "What if I forget my PIN?",
    answer: "Reset it from the settings. Since nothing else can open them, resetting deletes the sensitive clips, on every device; every other clip stays. While you know it, removing the PIN decrypts them back instead.",
  },
  {
    question: "How do snippets work?",
    answer: "Write <b>{date}</b>, <b>{time}</b> or <b>{datetime}</b> in a clip, and the moment you copy it goes in their place. A field like <b>{?Name}</b> is asked for in a small form first. Snippets fill in the same way when you paste them into a page.",
  },
  {
    question: "Can I put a clip straight into a page?",
    answer: "Yes: right-click a field and pick <b>Paste a Clip</b>, then one of your clips (pinned ones first, then the newest). Sensitive clips are never offered to pages. It needs a computer: Firefox for Android has no right-click menu.",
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
    question: "Which languages does Clave speak?",
    answer: "English, French, Spanish, German, Italian, Brazilian Portuguese and Arabic, right to left. It follows your browser's language, or you can pick one in the settings.",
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
