import type { TClipFields } from "./clips/model";

import { tryCatch } from "@eoussama/core";

import { detectKind } from "./clips/detect";
import { normalizeContent } from "./clips/model";



/** The ID of the context menu item that saves selected text, or what a field holds, as a clip. */
export const SAVE_CLIP_MENU = "clave:save-clip";

// The paste submenu's ID (`PASTE_MENU` in paste-menu.ts, which reads its entries back).
const PASTE_MENU_ID = "clave:paste";

/** How long the toolbar badge says a clip was saved, or couldn't be. */
export const BADGE_MS = 1_500;

/** The badge's background: the text color, which the browser's white badge text reads well on. */
const BADGE_COLOR = "#2D3250";

/** What a click on a context menu item tells. */
export type TMenuClick = {
  menuItemId: string | number;
  selectionText?: string;
  /** The click was in a field. */
  editable?: boolean;
  /** The frame clicked in. */
  frameId?: number;
};

/** Where Clave's menu items show: on selected text, in fields. */
type TMenuContext = "selection" | "editable";

/** The part of the context menus API used here. */
export type TMenus = {
  create: (properties: { id: string; title: string; contexts: [TMenuContext, ...Array<TMenuContext>]; parentId?: string }) => unknown;
  removeAll: () => Promise<void>;
};

/** The part of the toolbar action API used here. */
export type TBadge = {
  setBadgeText: (details: { text: string }) => Promise<void>;
  setBadgeBackgroundColor: (details: { color: string }) => Promise<void>;
};

/** What a field holds, read from the page. */
export type TFieldText = {
  text: string;
  /** A secret: the field is for a password, a one-time code, or a card's number or security code. */
  sensitive: boolean;
};

/** What the menu click needs: saving a clip, the toolbar badge, and reading the field clicked. */
export type TClipMenuApi = {
  add: (fields: TClipFields) => Promise<unknown>;
  badge: TBadge;
  /** Reads the field that has focus in a frame of the page clicked in. */
  readField: (frameId: number) => Promise<TFieldText | null>;
};

/**
 * Runs in the page, apart from this module (so it uses nothing outside
 * itself): reads the field right-clicked, which has focus, the part selected
 * in it or all of it, and tells whether it holds a secret.
 *
 * @returns What the field holds, or `null` when no field has focus.
 */
export function readField(): TFieldText | null {
  let element = document.activeElement;
  // A field inside a component's shadow tree.
  let inner = element?.shadowRoot?.activeElement ?? null;

  while (inner !== null) {
    element = inner;
    inner = element.shadowRoot?.activeElement ?? null;
  }

  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const { selectionStart: start, selectionEnd: end, value } = element;
    // Nothing selected (or no selection at all, for some input types) slices nothing: the whole value goes.
    const selected = value.slice(start ?? 0, end ?? 0);
    // A password field, or one the page marks for a password, a one-time code or a card's number or code.
    const secret = element instanceof HTMLInputElement
      && (element.type === "password" || /\b(?:current-password|new-password|one-time-code|cc-number|cc-csc)\b/.test(element.autocomplete));

    return { text: selected.length > 0 ? selected : value, sensitive: secret };
  }

  if (element instanceof HTMLElement && element.isContentEditable) {
    const selected = document.getSelection()?.toString() ?? "";

    // eslint-disable-next-line unicorn/prefer-dom-node-text-content -- innerText keeps the line breaks the editor shows.
    return { text: selected.length > 0 ? selected : element.innerText, sensitive: false };
  }

  return null;
}

/**
 * Turns text from a page into a new clip, tagged with what it holds. Only a
 * secret field's text is made sensitive: anything else taken for a password
 * would be hidden from sight and search, with no switch shown to undo it.
 *
 * @param text The text.
 * @param sensitive Whether it came from a secret field.
 * @returns The clip's fields, or `null` when there is nothing to save.
 */
export function menuClip(text: string | undefined, sensitive = false): TClipFields | null {
  const content = normalizeContent(text ?? "");

  if (content.length === 0) {
    return null;
  }

  const kind = detectKind(content);

  return { title: "", content, tags: kind === null ? [] : [kind], sensitive };
}

/**
 * Adds Clave's items to the context menus, once: anything left from before is
 * removed first, so they are never there twice. "Save as Clip" shows on selected
 * text and in fields; in fields, a submenu also offers clips to paste, when there are any.
 *
 * @param menus The context menus API.
 * @param titles The labels: "Save as Clip", and the paste submenu's.
 * @param titles.save The label of "Save as Clip".
 * @param titles.paste The label of the paste submenu.
 * @param choices The clips to paste, each with its entry's ID and label.
 * @returns Once added.
 */
export async function createClipMenus(menus: TMenus, titles: { save: string; paste: string }, choices: ReadonlyArray<{ id: string; title: string }> = []): Promise<void> {
  await menus.removeAll();
  menus.create({ id: SAVE_CLIP_MENU, title: titles.save, contexts: ["selection", "editable"] });

  if (choices.length > 0) {
    menus.create({ id: PASTE_MENU_ID, title: titles.paste, contexts: ["editable"] });

    for (const choice of choices) {
      menus.create({ ...choice, contexts: ["editable"], parentId: PASTE_MENU_ID });
    }
  }
}

/**
 * Shows a short text on the toolbar icon for a moment.
 *
 * @param badge The toolbar action API.
 * @param text The text.
 * @returns Once shown.
 */
export async function flash(badge: TBadge, text: string): Promise<void> {
  await badge.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await badge.setBadgeText({ text });

  setTimeout(() => void badge.setBadgeText({ text: "" }), BADGE_MS);
}

/**
 * Saves a new clip when "Save as Clip" was clicked: what the field clicked
 * holds (sensitive when it's a secret), else the selected text. The toolbar
 * icon says how it went: `+1`, or `!` when nothing could be saved.
 *
 * @param click The menu click.
 * @param api Saving, the badge, and reading the field.
 * @returns Whether a clip was saved.
 */
export async function saveFromMenu(click: TMenuClick, api: TClipMenuApi): Promise<boolean> {
  if (click.menuItemId !== SAVE_CLIP_MENU) {
    return false;
  }

  let field: TFieldText | null = null;

  // A field's text isn't given with the click when it's a password: it's read from the page.
  if (click.editable === true) {
    const [, read] = await tryCatch(async () => api.readField(click.frameId ?? 0));

    field = read ?? null;
  }

  const fields = (field === null ? null : menuClip(field.text, field.sensitive)) ?? menuClip(click.selectionText);

  if (fields === null) {
    await flash(api.badge, "!");

    return false;
  }

  const [error] = await tryCatch(async () => api.add(fields));

  if (error !== null) {
    console.error("[clave] Could not save a clip from the menu.", error);
    await flash(api.badge, "!");

    return false;
  }

  await flash(api.badge, "+1");

  return true;
}
