import type { TBadge, TMenuClick } from "./clip-menu";
import type { TClip } from "./clips/model";

import { tryCatch } from "@eoussama/core";

import { flash } from "./clip-menu";
import { sortClips } from "./clips/sort";
import { fillSnippet } from "./snippets";



/** The ID of the context menu item that holds the clips to paste, in fields. */
export const PASTE_MENU = "clave:paste";

/** How many clips the paste menu offers: the pinned ones, then the newest. */
export const PASTE_LIMIT = 10;

const PASTE_PREFIX = `${PASTE_MENU}:`;
const LABEL_LENGTH = 40;

/** A clip the paste menu offers. */
export type TPasteChoice = { id: string; title: string };

/** What a paste needs: the clip, putting text in the page, noting the use, and the toolbar badge. */
export type TPasteApi = {
  clip: (id: string) => Promise<TClip | undefined>;
  /** Puts text at the caret of the field that has focus, in a frame of the page clicked in. */
  insert: (frameId: number, text: string) => Promise<boolean>;
  used: (id: string) => Promise<void>;
  badge: TBadge;
};

/**
 * How a clip shows in the paste menu: its title, else its content, on one line and kept short.
 * Ampersands are doubled, as menus take a single one for an access key.
 *
 * @param clip The clip.
 * @returns The label.
 */
export function pasteLabel(clip: Pick<TClip, "title" | "content">): string {
  const text = (clip.title.length > 0 ? clip.title : clip.content).replace(/\s+/gu, " ").trim();
  const short = text.length > LABEL_LENGTH ? `${text.slice(0, LABEL_LENGTH - 1)}…` : text;

  return short.replaceAll("&", "&&");
}

/**
 * The clips the paste menu offers: none that's sensitive (a page is no place to ask for the PIN), and no file,
 * the pinned ones first, then the newest.
 *
 * @param clips The clips.
 * @returns The menu's entries.
 */
export function pasteChoices(clips: ReadonlyArray<TClip>): Array<TPasteChoice> {
  return sortClips(clips.filter(clip => !clip.sensitive && clip.file === null), "newest")
    .slice(0, PASTE_LIMIT)
    .map(clip => ({ id: `${PASTE_PREFIX}${clip.id}`, title: pasteLabel(clip) }));
}

/**
 * The clip a paste menu entry stands for.
 *
 * @param menuItemId The entry's ID.
 * @returns The clip's ID, or `null` for another entry.
 */
export function pastedClipId(menuItemId: string | number): string | null {
  return typeof menuItemId === "string" && menuItemId.startsWith(PASTE_PREFIX) ? menuItemId.slice(PASTE_PREFIX.length) : null;
}

/**
 * Runs in the page, apart from this module (so it uses nothing outside itself): asks
 * for a snippet's fields with the page's own prompt, then puts the text at the caret
 * of the field that has focus, in place of what is selected there.
 *
 * @param text The text, the date and time already filled in.
 * @returns Whether it was put in (not when a field was cancelled, or no field has focus).
 */
export function insertText(text: string): boolean {
  let filled = text;

  for (const name of new Set([...text.matchAll(/\{\?([^{}\n]{1,40})\}/gu)].map(match => match[1]!.trim()))) {
    // eslint-disable-next-line no-alert -- a page has no room for Clave's own dialog: its prompt is the way to ask.
    const value = prompt(name);

    if (value === null) {
      return false;
    }

    filled = filled.replace(/\{\?([^{}\n]{1,40})\}/gu, (placeholder, field: string) => (field.trim() === name ? value : placeholder));
  }

  let element = document.activeElement;
  let inner = element?.shadowRoot?.activeElement ?? null;

  while (inner !== null) {
    element = inner;
    inner = element.shadowRoot?.activeElement ?? null;
  }

  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    try {
      element.setRangeText(filled, element.selectionStart ?? element.value.length, element.selectionEnd ?? element.value.length, "end");
    }
    catch {
      // Fields that keep no caret (an email field, a number one) take it at their end.
      element.value += filled;
    }

    // The page hears of it as if typed.
    element.dispatchEvent(new Event("input", { bubbles: true }));

    return true;
  }

  if (element instanceof HTMLElement && element.isContentEditable) {
    // The only way an editor (and the page's own handling) takes text as if typed.
    return document.execCommand("insertText", false, filled);
  }

  return false;
}

/**
 * Pastes a clip into the page from the paste menu: its date and time filled in, and its fields
 * asked for in the page. A clip it couldn't paste shows `!` on the toolbar icon.
 *
 * @param click The menu click.
 * @param api What a paste needs.
 * @returns Whether it was pasted.
 */
export async function pasteFromMenu(click: TMenuClick, api: TPasteApi): Promise<boolean> {
  const id = pastedClipId(click.menuItemId);

  if (id === null) {
    return false;
  }

  const clip = await api.clip(id);
  const [error, inserted] = clip === undefined ? [null, false] : await tryCatch(async () => api.insert(click.frameId ?? 0, fillSnippet(clip.content, {}, new Date())));

  if (error !== null || inserted !== true) {
    if (error !== null) {
      console.error("[clave] Could not paste a clip.", error);
    }

    await flash(api.badge, "!");

    return false;
  }

  await api.used(id);

  return true;
}
