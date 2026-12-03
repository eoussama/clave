import type { TMessages } from "~/lib/locale";

import { resolve } from "node:path";

import { generateChromeMessages, parseMessagesFile } from "@wxt-dev/i18n/build";
import { describe, expect, it } from "vitest";

import { cachedLocale, cacheLocale, isLocale, isMessages, localeOf, LOCALES, translate } from "~/lib/locale";



/**
 * Reads a language's messages, as the build writes them to `_locales`.
 *
 * @param locale The language.
 * @returns Its messages.
 */
async function messagesOf(locale: string): Promise<TMessages> {
  return generateChromeMessages(await parseMessagesFile(resolve(import.meta.dirname, `../../src/locales/${locale}.yml`))) as TMessages;
}

/**
 * Page storage that remembers what it's given, or fails as storage can when it's off.
 *
 * @param failing Which call throws, if any.
 * @returns The storage, and what it holds.
 */
function storage(failing?: "get" | "set"): Pick<Storage, "getItem" | "setItem"> & { items: Map<string, string> } {
  const items = new Map<string, string>();

  return {
    items,
    getItem: (key) => {
      if (failing === "get") {
        throw new Error("Storage is off.");
      }

      return items.get(key) ?? null;
    },
    setItem: (key, value) => {
      if (failing === "set") {
        throw new Error("Storage is full.");
      }

      items.set(key, value);
    },
  };
}

describe("languages", () => {
  it("lists each language as its own messages name it", async () => {
    for (const locale of LOCALES) {
      const messages = await messagesOf(locale.id);

      expect(localeOf(messages.meta_lang!.message), locale.id).toBe(locale.id);
    }

    expect(LOCALES.map(locale => locale.name)).toEqual(["English", "Français", "Español", "Deutsch", "Italiano", "Português (Brasil)", "العربية"]);
  });

  it("tells Clave's languages from others", () => {
    expect(isLocale("pt_BR")).toBe(true);
    expect(isLocale("pt-BR")).toBe(false);
    expect(isLocale("ja")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it("reads a language tag as one of Clave's languages, else English", () => {
    expect(localeOf("fr")).toBe("fr");
    expect(localeOf("pt-BR")).toBe("pt_BR");
    expect(localeOf("ja")).toBe("en");
  });

  it("checks a messages file", () => {
    expect(isMessages({ a: { message: "A" } })).toBe(true);
    expect(isMessages({})).toBe(true);
    expect(isMessages({ a: { message: 1 } })).toBe(false);
    expect(isMessages({ a: "A" })).toBe(false);
    expect(isMessages([])).toBe(false);
    expect(isMessages(null)).toBe(false);
  });
});

describe("translating", () => {
  const english: TMessages = {
    greeting: { message: "Hello" },
    common_close: { message: "Close" },
    settings_pinLength: { message: "Use $1 to $2 characters." },
    list_picked: { message: "$1 picked" },
    two: { message: "One clip | $1 clips" },
    three: { message: "No clips | One clip | $1 clips" },
  };
  const french: TMessages = { common_close: { message: "Fermer" } };

  it("finds a message by its key, dots as underscores, in the language or else in the fallback", () => {
    expect(translate(french, english, "common.close", [])).toBe("Fermer");
    expect(translate(french, english, "greeting", [])).toBe("Hello");
    expect(translate(french, english, "missing.key", [])).toBe("missing.key");
  });

  it("fills in the substitutions, a count standing for the first, and one not given as nothing, as the browser does", () => {
    expect(translate(english, english, "settings.pinLength", [[4, 64]])).toBe("Use 4 to 64 characters.");
    expect(translate(english, english, "settings.pinLength", [["4"]])).toBe("Use 4 to  characters.");
    expect(translate(english, english, "list.picked", [3])).toBe("3 picked");
    expect(translate(english, english, "list.picked", [undefined, null])).toBe(" picked");
  });

  it("picks a plural form by the count", () => {
    expect(translate(english, english, "two", [1])).toBe("One clip");
    expect(translate(english, english, "two", [0])).toBe("0 clips");
    expect(translate(english, english, "two", [2])).toBe("2 clips");
    expect(translate(english, english, "three", [0])).toBe("No clips");
    expect(translate(english, english, "three", [1])).toBe("One clip");
    expect(translate(english, english, "three", [5])).toBe("5 clips");
    expect(translate(english, english, "greeting", [5])).toBe("Hello");
  });

  it("reads the real messages: French, with its plurals", async () => {
    const [fr, en] = await Promise.all([messagesOf("fr"), messagesOf("en")]);

    expect(translate(fr, en, "settings.title", [])).toBe("Paramètres");
    expect(translate(en, en, "import.foundClave", [0])).toBe("No clips in this Clave backup.");
    expect(translate(en, en, "import.foundClave", [3])).toBe("3 clips in this Clave backup.");
  });
});

describe("the language kept for the next opening", () => {
  it("keeps the one picked, or none to follow the browser", () => {
    const cache = storage();

    expect(cachedLocale(cache)).toBeNull();
    expect(cacheLocale(cache, "fr")).toBe(true);
    expect(cachedLocale(cache)).toBe("fr");
    expect(cacheLocale(cache, "fr")).toBe(false);
    expect(cacheLocale(cache, null)).toBe(true);
    expect(cache.items.get("clave:language")).toBe("");
    expect(cachedLocale(cache)).toBeNull();
    expect(cacheLocale(cache, null)).toBe(false);
  });

  it("ignores a value that isn't one of Clave's languages", () => {
    const cache = storage();

    cache.items.set("clave:language", "ja");
    expect(cachedLocale(cache)).toBeNull();
  });

  it("never says it changed when page storage is off, so a page can't reload over and over", () => {
    expect(cachedLocale()).toBeNull();
    expect(cacheLocale(undefined, "fr")).toBe(false);
    expect(cachedLocale(storage("get"))).toBeNull();
    expect(cacheLocale(storage("set"), "fr")).toBe(false);
    expect(cacheLocale(storage("get"), "fr")).toBe(false);
  });
});
