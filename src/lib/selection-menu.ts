import type { TClipFields } from "./clips/model";

import { detectKind } from "./clips/detect";
import { normalizeContent } from "./clips/model";



/** The ID of the context menu item that saves the selected text. */
export const SAVE_SELECTION_MENU = "clave:save-selection";

/** How long the toolbar badge says a clip was saved, or couldn't be. */
export const BADGE_MS = 1_500;

/** The badge's background: the text color, which the browser's white badge text reads well on. */
const BADGE_COLOR = "#2D3250";

/** What a click on a context menu item tells. */
export type TMenuClick = {
  menuItemId: string | number;
  selectionText?: string;
};

/** The part of the context menus API used here. */
export type TMenus = {
  create: (properties: { id: string; title: string; contexts: ["selection"] }) => unknown;
  removeAll: () => Promise<void>;
};

/** The part of the toolbar action API used here. */
export type TBadge = {
  setBadgeText: (details: { text: string }) => Promise<void>;
  setBadgeBackgroundColor: (details: { color: string }) => Promise<void>;
};

/**
 * Turns selected text into a new clip, tagged with what it holds. Unlike in
 * the popup, a password isn't made sensitive: there is no switch to see, and
 * a clip wrongly taken for one would be hidden from sight and search.
 *
 * @param text The selected text.
 * @returns The clip's fields, or `null` when there is nothing to save.
 */
export function selectionClip(text: string | undefined): TClipFields | null {
  const content = normalizeContent(text ?? "");

  if (content.length === 0) {
    return null;
  }

  const kind = detectKind(content);

  return { title: "", content, tags: kind === null ? [] : [kind], sensitive: false };
}

/**
 * Adds the "save to Clave" item to the menu shown on selected text, once:
 * anything left from before is removed first, so it is never there twice.
 *
 * @param menus The context menus API.
 * @param title The item's label; `%s` stands for the selected text.
 * @returns Once added.
 */
export async function createSelectionMenu(menus: TMenus, title: string): Promise<void> {
  await menus.removeAll();
  menus.create({ id: SAVE_SELECTION_MENU, title, contexts: ["selection"] });
}

/**
 * Shows a short text on the toolbar icon for a moment.
 *
 * @param badge The toolbar action API.
 * @param text The text.
 * @returns Once shown.
 */
async function flash(badge: TBadge, text: string): Promise<void> {
  await badge.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await badge.setBadgeText({ text });

  setTimeout(() => void badge.setBadgeText({ text: "" }), BADGE_MS);
}

/**
 * Saves the selected text as a new clip when the "save to Clave" item was
 * clicked, and says so on the toolbar icon: `+1`, or `!` when it couldn't be saved.
 *
 * @param click The menu click.
 * @param add Saves a new clip.
 * @param badge The toolbar action API.
 * @returns Whether a clip was saved.
 */
export async function saveSelection(click: TMenuClick, add: (fields: TClipFields) => Promise<unknown>, badge: TBadge): Promise<boolean> {
  if (click.menuItemId !== SAVE_SELECTION_MENU) {
    return false;
  }

  const fields = selectionClip(click.selectionText);

  if (fields === null) {
    return false;
  }

  try {
    await add(fields);
  }
  catch (error) {
    console.error("[clave] Could not save the selected text.", error);
    await flash(badge, "!");

    return false;
  }

  await flash(badge, "+1");

  return true;
}
