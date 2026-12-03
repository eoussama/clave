import type { TMessages } from "~/lib/locale";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { browserLocale, fetchMessages, i18n, loadCachedLocale, loadLocale } from "~/lib/i18n";



// The browser's own i18n, in the language the browser shows the extension in.
const browser = vi.hoisted(() => ({ lang: "en" }));

vi.mock("#i18n", () => ({
  i18n: {
    t: (key: string, ...args: Array<unknown>) => (key === "meta.lang" ? browser.lang : `browser:${key}${args.length > 0 ? JSON.stringify(args) : ""}`),
  },
}));

const FRENCH: TMessages = { settings_title: { message: "Paramètres" }, list_picked: { message: "$1 choisis" } };
const ENGLISH: TMessages = { settings_title: { message: "Settings" }, about_title: { message: "About" } };

/**
 * Loads messages from memory, by language, and remembers what was asked.
 *
 * @param files The files, by language.
 * @returns The loader, and the languages asked for.
 */
function loader(files: Record<string, unknown>): { load: (locale: string) => Promise<unknown>; asked: Array<string> } {
  const asked: Array<string> = [];

  return {
    asked,
    load: async (locale) => {
      asked.push(locale);

      return files[locale];
    },
  };
}

beforeEach(async () => {
  browser.lang = "en";
  await loadLocale(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the browser's language", () => {
  it("is the language the browser shows Clave in, or English for one Clave doesn't have", () => {
    expect(browserLocale()).toBe("en");

    browser.lang = "pt-BR";
    expect(browserLocale()).toBe("pt_BR");

    browser.lang = "ja";
    expect(browserLocale()).toBe("en");
  });

  it("gives the messages while none is picked", () => {
    expect(i18n.t("settings.title")).toBe("browser:settings.title");
    expect(i18n.t("list.picked", [3])).toBe("browser:list.picked[[3]]");
  });
});

describe("a language picked", () => {
  it("shows in it, with English for what it lacks", async () => {
    const { load, asked } = loader({ fr: FRENCH, en: ENGLISH });

    expect(await loadLocale("fr", load)).toBe("fr");
    expect(asked).toEqual(["fr", "en"]);
    expect(i18n.t("settings.title")).toBe("Paramètres");
    expect(i18n.t("list.picked", [3])).toBe("3 choisis");
    expect(i18n.t("about.title")).toBe("About");
  });

  it("loads nothing when it's the browser's own, or none", async () => {
    const { load, asked } = loader({ fr: FRENCH, en: ENGLISH });

    browser.lang = "fr";
    expect(await loadLocale("fr", load)).toBe("fr");
    expect(await loadLocale(null, load)).toBe("fr");
    expect(asked).toEqual([]);
    expect(i18n.t("settings.title")).toBe("browser:settings.title");
  });

  it("goes back to the browser's after one picked before", async () => {
    await loadLocale("fr", loader({ fr: FRENCH, en: ENGLISH }).load);
    expect(await loadLocale(null)).toBe("en");
    expect(i18n.t("settings.title")).toBe("browser:settings.title");
  });

  it("keeps the browser's when its messages can't be loaded or read", async () => {
    await loadLocale("fr", loader({ fr: FRENCH, en: ENGLISH }).load);

    expect(await loadLocale("de", async () => Promise.reject(new Error("Not found.")))).toBe("en");
    expect(i18n.t("settings.title")).toBe("browser:settings.title");

    expect(await loadLocale("de", loader({ de: "not messages", en: ENGLISH }).load)).toBe("en");
    expect(await loadLocale("de", loader({ de: FRENCH, en: null }).load)).toBe("en");
    expect(i18n.t("settings.title")).toBe("browser:settings.title");
  });

  it("starts in the one kept from the last opening", async () => {
    const { load } = loader({ fr: FRENCH, en: ENGLISH });
    const cache = { getItem: () => "fr", setItem: () => {} };

    expect(await loadCachedLocale(cache, load)).toBe("fr");
    expect(i18n.t("settings.title")).toBe("Paramètres");
    expect(await loadCachedLocale(undefined, load)).toBe("en");
  });

  it("reads its messages from the extension's own files", async () => {
    const fetch = vi.fn(async () => ({ json: async () => FRENCH }));

    vi.stubGlobal("fetch", fetch);
    expect(await fetchMessages("fr")).toEqual(FRENCH);
    expect(fetch).toHaveBeenCalledExactlyOnceWith("/_locales/fr/messages.json");

    // The default loader is that one.
    expect(await loadLocale("fr")).toBe("fr");
    expect(i18n.t("settings.title")).toBe("Paramètres");
  });
});
