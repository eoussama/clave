/** What a shortcut does in the popup. */
/** `move` and `menu` are only listed in the help: the list and the browser handle those keys themselves. */
export type TShortcut = "new" | "paste" | "pasteNow" | "search" | "next" | "previous" | "copy" | "view" | "edit" | "move" | "menu" | "save" | "help";

/** Where the key was pressed. */
export type TShortcutContext = {
  /** Focus is in a text field, where letters are typed rather than taken as shortcuts. */
  typing: boolean;
  /** A dialog is open. */
  dialog: boolean;
};

type TKey = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** The shortcuts, as shown in the help, in order. */
export const SHORTCUTS: ReadonlyArray<{ keys: ReadonlyArray<string>; action: TShortcut }> = [
  { keys: ["N"], action: "new" },
  // Taken from the paste itself rather than the key press, so the clipboard is read without a permission.
  { keys: ["Ctrl", "V"], action: "paste" },
  // The same, saved right away as the new clip dialog would fill it in, with no dialog.
  { keys: ["Ctrl", "Shift", "V"], action: "pasteNow" },
  { keys: ["/"], action: "search" },
  { keys: ["↓"], action: "next" },
  { keys: ["↑"], action: "previous" },
  { keys: ["C"], action: "copy" },
  { keys: ["O"], action: "view" },
  { keys: ["E"], action: "edit" },
  // In the newest-first order or your own; the list moves it (clip-list.svelte).
  { keys: ["Alt", "↑ ↓"], action: "move" },
  // The browser's own key for a context menu, which the row opens as its menu.
  { keys: ["Shift", "F10"], action: "menu" },
  { keys: ["Ctrl", "Enter"], action: "save" },
  { keys: ["?"], action: "help" },
];

/**
 * Tells which shortcut a key press is, if any. Letters only count outside
 * text fields and without modifiers, so they never get in the way of typing
 * or of the browser's own shortcuts.
 *
 * @param event The key press.
 * @param context Where it was pressed.
 * @returns The shortcut, or `null`.
 */
export function shortcutFor(event: TKey, context: TShortcutContext): TShortcut | null {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    return context.dialog ? "save" : null;
  }

  if (context.dialog || event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }

  if (event.key === "ArrowDown") {
    return "next";
  }

  if (event.key === "ArrowUp") {
    return "previous";
  }

  if (context.typing) {
    return null;
  }

  switch (event.key.toLowerCase()) {
    case "n":
      return "new";

    case "/":
      return "search";

    case "c":
      return "copy";

    case "o":
      return "view";

    case "e":
      return "edit";

    case "?":
      return "help";

    default:
      return null;
  }
}

/**
 * Tells whether a key press is Ctrl+Shift+V (⌘+Shift+V on a Mac), whose
 * paste saves a clip right away. The paste itself can't tell, so the key
 * press before it does.
 *
 * @param event The key press.
 * @returns Whether it is.
 */
export function isPasteNow(event: TKey): boolean {
  return (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === "v";
}

/**
 * Tells whether an element takes typed text, so letter keys there are left alone.
 *
 * @param element The focused element.
 * @returns Whether it is a text field.
 */
export function isTyping(element: Element | null): boolean {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
    return true;
  }

  if (element instanceof HTMLInputElement) {
    return !["button", "checkbox", "radio", "submit", "reset"].includes(element.type);
  }

  return element instanceof HTMLElement && element.isContentEditable;
}
