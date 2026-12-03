import type { TArgument, TLocale, TLocaleCache, TMessages } from "./locale";


import { tryCatch } from "@eoussama/core";



// The browser's own messages, in its language. Everything else reads them through `i18n` below.
// eslint-disable-next-line no-restricted-imports
import { i18n as browserI18n } from "#i18n";

import { cachedLocale, isMessages, localeOf, translate } from "./locale";



/** Fetches a language's messages file. */
export type TMessagesLoader = (locale: TLocale) => Promise<unknown>;

type TTranslate = (key: string, ...args: Array<TArgument>) => string;

// The messages of the language picked, when it isn't the browser's, and English's, for any it lacks.
let picked: { messages: TMessages; english: TMessages } | null = null;

/**
 * Clave's messages, in the language picked in the settings, or else the
 * browser's. Everything reads its text from here rather than from `#i18n`,
 * which only knows the browser's language.
 */
export const i18n: typeof browserI18n = {
  t: ((key, ...args) => (picked === null ? (browserI18n.t as TTranslate)(key, ...args) : translate(picked.messages, picked.english, key, args))) as TTranslate as typeof browserI18n.t,
};

/**
 * Tells which language the browser shows Clave in, when none is picked: its
 * own, or English when Clave doesn't have it.
 *
 * @returns The language.
 */
export function browserLocale(): TLocale {
  return localeOf(browserI18n.t("meta.lang"));
}

/**
 * Fetches a language's messages, from the extension's own `_locales`.
 *
 * @param locale The language.
 * @returns The parsed file.
 */
export async function fetchMessages(locale: TLocale): Promise<unknown> {
  const response = await fetch(`/_locales/${locale}/messages.json`);

  return response.json() as Promise<unknown>;
}

/**
 * Shows Clave in a language: the browser's for its own (or none picked),
 * else the one picked, whose messages are loaded first, with English for any
 * it lacks. When they can't be loaded, the browser's language stays.
 *
 * @param locale The language picked, or `null` for the browser's.
 * @param load Fetches a language's messages.
 * @returns The language shown now.
 */
export async function loadLocale(locale: TLocale | null, load: TMessagesLoader = fetchMessages): Promise<TLocale> {
  const own = browserLocale();

  if (locale === null || locale === own) {
    picked = null;

    return own;
  }

  const [failure, files] = await tryCatch(async () => Promise.all([load(locale), load("en")]));

  if (failure !== null || !isMessages(files[0]) || !isMessages(files[1])) {
    picked = null;

    return own;
  }

  picked = { messages: files[0], english: files[1] };

  return locale;
}

/**
 * Shows a page in the language picked last, kept from the last opening, so
 * it's drawn in it from the first frame, before the settings load.
 *
 * @param cache Where the language was kept.
 * @param load Fetches a language's messages.
 * @returns The language shown.
 */
export async function loadCachedLocale(cache?: TLocaleCache, load: TMessagesLoader = fetchMessages): Promise<TLocale> {
  return loadLocale(cachedLocale(cache), load);
}
