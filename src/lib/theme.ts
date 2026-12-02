import type { TTheme } from "./clips/settings";

import { tryCatchSync } from "@eoussama/core";

import { THEMES } from "./clips/settings";
import { isOneOf } from "./clips/values";



/** Where the last scheme is cached for the next opening: the popup's own page storage. */
export type TThemeCache = Pick<Storage, "getItem" | "setItem">;

const CACHE_KEY = "clave:theme";

/**
 * Applies a color scheme to the page: `data-theme` for a picked one, none to follow the system.
 *
 * @param root The page's root element.
 * @param theme The scheme.
 * @param cache Where to remember it for the next opening, if anywhere.
 */
export function applyTheme(root: HTMLElement, theme: TTheme, cache?: TThemeCache): void {
  if (theme === "system") {
    delete root.dataset.theme;
  }
  else {
    root.dataset.theme = theme;
  }

  // Page storage can be off (some private modes); the scheme still applies.
  // Stryker disable next-line OptionalChaining: with no cache, the throw is caught the same way.
  tryCatchSync(() => cache?.setItem(CACHE_KEY, theme));
}

/**
 * Applies the scheme remembered from last time, before the settings have loaded.
 *
 * @param root The page's root element.
 * @param cache Where it was remembered.
 */
export function applyCachedTheme(root: HTMLElement, cache?: TThemeCache): void {
  // Stryker disable next-line OptionalChaining: with no cache, the throw is caught the same way.
  const [, cached] = tryCatchSync(() => cache?.getItem(CACHE_KEY) ?? null);

  if (isOneOf(THEMES, cached)) {
    applyTheme(root, cached);
  }
}
