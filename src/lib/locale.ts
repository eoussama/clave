import { isObject, tryCatchSync } from "@eoussama/core";



/**
 * The languages Clave comes in: each one's folder in `_locales`, and its name
 * as its speakers write it, so anyone finds their own in the list.
 */
export const LOCALES = [
  { id: "en", name: "English" },
  { id: "fr", name: "Français" },
  { id: "es", name: "Español" },
  { id: "de", name: "Deutsch" },
  { id: "it", name: "Italiano" },
  { id: "pt_BR", name: "Português (Brasil)" },
  { id: "ar", name: "العربية" },
] as const;

export type TLocale = typeof LOCALES[number]["id"];

/** The messages of one language, as in its `_locales/<id>/messages.json`. */
export type TMessages = Record<string, { message: string }>;

/** What `t` takes after the key: substitutions, a count to pick a plural form, or nothing. */
export type TArgument = number | ReadonlyArray<string | number> | null | undefined;

/** Where the language picked is kept for the next opening: the extension pages' own storage. */
export type TLocaleCache = Pick<Storage, "getItem" | "setItem">;

const CACHE_KEY = "clave:language";

/**
 * Tells whether a value is one of Clave's languages.
 *
 * @param value A value.
 * @returns Whether it is.
 */
export function isLocale(value: unknown): value is TLocale {
  return LOCALES.some(locale => locale.id === value);
}

/**
 * Tells which of Clave's languages a language tag is, as its messages give it
 * (`pt-BR` is `pt_BR`).
 *
 * @param lang The tag.
 * @returns The language, or English for one Clave doesn't have.
 */
export function localeOf(lang: string): TLocale {
  const id = lang.replace("-", "_");

  return isLocale(id) ? id : "en";
}

/**
 * Checks that a file's content is a language's messages.
 *
 * @param value The parsed file.
 * @returns Whether it is.
 */
export function isMessages(value: unknown): value is TMessages {
  return isObject(value) && Object.values(value).every(entry => isObject(entry) && typeof entry.message === "string");
}

/**
 * Finds a message and fills it in, as the browser's own i18n does for
 * `@wxt-dev/i18n`: a key's dots become underscores, `$1`… take the
 * substitutions (a count stands for the first; one not given comes out
 * empty), and a count picks a plural
 * form, the forms set apart with ` | ` (one and other, or none, one and other).
 * A message missing in the language comes from the fallback, as the browser
 * falls back to the default language.
 *
 * @param messages The language's messages.
 * @param fallback The messages to fall back on.
 * @param key The message's key.
 * @param args Substitutions, a count, or both.
 * @returns The message, or the key when there's none.
 */
export function translate(messages: TMessages, fallback: TMessages, key: string, args: ReadonlyArray<TArgument>): string {
  const name = key.replaceAll(".", "_");
  const count = args.find(arg => typeof arg === "number");
  const subs = args.find(arg => Array.isArray(arg)) as ReadonlyArray<string | number | undefined> | undefined ?? [count];
  const message = (messages[name] ?? fallback[name])?.message ?? key;
  // One not given comes out empty, as the browser's does.
  const filled = message.replace(/\$(\d)/g, (_, index: string) => String(subs[Number(index) - 1] ?? ""));

  if (count === undefined) {
    return filled;
  }

  const forms = filled.split(" | ");

  return forms.length === 2 ? forms[count === 1 ? 0 : 1]! : forms[Math.min(count, forms.length - 1)]!;
}

/**
 * Reads the language picked last, kept for the next opening.
 *
 * @param cache Where it was kept.
 * @returns The language, or `null` to follow the browser's.
 */
export function cachedLocale(cache?: TLocaleCache): TLocale | null {
  // Page storage can be off (some private modes): then the browser's language shows until the settings load.
  // Stryker disable next-line OptionalChaining: with no cache, the throw is caught the same way.
  const [, cached] = tryCatchSync(() => cache?.getItem(CACHE_KEY) ?? null);

  return isLocale(cached) ? cached : null;
}

/**
 * Keeps the language picked for the next opening.
 *
 * @param cache Where to keep it.
 * @param locale The language, or `null` to follow the browser's.
 * @returns Whether it was kept and differs from the one kept before: never
 * when page storage is off, so a page can't reload over and over for it.
 */
export function cacheLocale(cache: TLocaleCache | undefined, locale: TLocale | null): boolean {
  const before = cachedLocale(cache);

  // Stryker disable next-line OptionalChaining: with no cache, the throw is caught the same way.
  tryCatchSync(() => cache?.setItem(CACHE_KEY, locale ?? ""));

  // Read back: storage that takes the value but can't give it back counts as off.
  return before !== locale && cachedLocale(cache) === locale;
}
