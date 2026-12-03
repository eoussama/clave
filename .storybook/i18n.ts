import type { TArgument, TMessages } from "../src/lib/locale";

import { translate } from "../src/lib/locale";



export type { TMessages };

/** The `i18n` stories get: the extension's, plus a way to switch languages from the toolbar. */
export type TStoryI18n = {
  t: (key: string, ...args: Array<TArgument>) => string;
  /** Switches the language; one with no messages falls back to English. */
  setLocale: (locale: string) => void;
};

/**
 * Builds the `i18n` that `#i18n` gives the extension, from the messages of
 * every language, so stories show the real text without the browser's i18n
 * API. It finds and fills in messages as the extension does for a language
 * picked in its settings, with English for any a language lacks.
 *
 * @param locales The messages, by language.
 * @returns The `i18n` object.
 */
export function createStoryI18n(locales: Record<string, TMessages>): TStoryI18n {
  const english = locales.en ?? {};
  let messages = english;

  return {
    setLocale(locale) {
      messages = locales[locale] ?? english;
    },
    t: (key, ...args) => translate(messages, english, key, args),
  };
}
