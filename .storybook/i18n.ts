/** Messages by Chrome key (`detail_titleCreate`), as WXT writes them to `_locales/en/messages.json`. */
export type TMessages = Record<string, { message: string }>;

type TArgument = number | Array<string | number> | undefined;

/** The `i18n` stories get: the extension's, plus a way to switch languages from the toolbar. */
export type TStoryI18n = {
  t: (key: string, ...args: Array<TArgument>) => string;
  /** Switches the language; one with no messages falls back to English. */
  setLocale: (locale: string) => void;
};

/**
 * Builds the `i18n` that `#i18n` gives the extension, from the messages of
 * every language, so stories show the real text without the browser's i18n API.
 * Follows `@wxt-dev/i18n`: a key's dots become underscores, `$1`… take the
 * substitutions, and a count picks the plural form (`one | other`). A message
 * missing in a language comes in English, as in the browser.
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
    t(key, ...args) {
      const count = args.find(arg => typeof arg === "number");
      const subs = args.find(arg => Array.isArray(arg)) ?? (count === undefined ? [] : [String(count)]);
      const name = key.replaceAll(".", "_");
      let message = messages[name]?.message ?? english[name]?.message ?? key;

      message = message.replace(/\$(\d)/g, (match, index: string) => String(subs[Number(index) - 1] ?? match));

      if (count !== undefined) {
        const forms = message.split(" | ");

        message = forms.length === 2 ? forms[count === 1 ? 0 : 1]! : forms[Math.min(count, forms.length - 1)]!;
      }

      return message;
    },
  };
}
