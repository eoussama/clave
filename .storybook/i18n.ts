/** Messages by Chrome key (`detail_titleCreate`), as WXT writes them to `_locales/en/messages.json`. */
export type TMessages = Record<string, { message: string }>;

type TArgument = number | Array<string | number> | undefined;

/**
 * Builds the `i18n` that `#i18n` gives the extension, from the English
 * messages, so stories show the real text without the browser's i18n API.
 * Follows `@wxt-dev/i18n`: a key's dots become underscores, `$1`… take the
 * substitutions, and a count picks the plural form (`one | other`).
 *
 * @param messages The English messages.
 * @returns The `i18n` object.
 */
export function createStoryI18n(messages: TMessages): { t: (key: string, ...args: Array<TArgument>) => string } {
  return {
    t(key, ...args) {
      const count = args.find(arg => typeof arg === "number");
      const subs = args.find(arg => Array.isArray(arg)) ?? (count === undefined ? [] : [String(count)]);
      let message = messages[key.replaceAll(".", "_")]?.message ?? key;

      message = message.replace(/\$(\d)/g, (match, index: string) => String(subs[Number(index) - 1] ?? match));

      if (count !== undefined) {
        const forms = message.split(" | ");

        message = forms.length === 2 ? forms[count === 1 ? 0 : 1]! : forms[Math.min(count, forms.length - 1)]!;
      }

      return message;
    },
  };
}
