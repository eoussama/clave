import type { Page } from "@playwright/test";
import type { TMessages } from "../../src/lib/locale";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { translate } from "../../src/lib/locale";

import { clipRows, expect, record, test } from "./fixtures";



// The part of the extension API used inside `evaluate` callbacks, which run in the popup.
declare const chrome: { i18n: { getMessage: (name: string, substitutions?: ReadonlyArray<string>) => string } };



test.describe("in Arabic", () => {
  test.use({ locale: "ar" });

  test("speaks Arabic, right to left, with menus opening that way", async ({ seed, openPopup }) => {
    await seed({ sync: { "c:aaaaaaaaaa": record("Hello", 1, { t: "Greet" }) } });

    const popup = await openPopup();

    expect(await popup.evaluate(() => [document.documentElement.lang, document.documentElement.dir])).toEqual(["ar", "rtl"]);
    await expect(popup.getByRole("button", { name: "حفظ مقطع جديد..." })).toBeVisible();

    // Empty, the search runs the popup's way, its placeholder by its icon; typed in English, it runs left to right.
    const search = popup.locator(".search__input");
    const direction = async (): Promise<string> => search.evaluate(element => getComputedStyle(element).direction);

    expect(await direction()).toBe("rtl");
    await search.fill("hello");
    expect(await direction()).toBe("ltr");
    await search.fill("");

    // The row's menu opens at the pointer, to its left; its "Copy as" submenu opens to the left too.
    const row = clipRows(popup).first();

    await row.click({ button: "right", position: { x: 345, y: 20 } });

    const menu = popup.getByRole("menu").first();
    const copyAs = menu.getByRole("menuitem").filter({ has: popup.locator(".menu__more") }).first();
    const rowBox = await row.boundingBox();
    const menuBox = await menu.boundingBox();

    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(rowBox!.x + 345 + 1);
    // Its arrow points that way.
    expect(await copyAs.locator(".menu__more").evaluate(more => getComputedStyle(more).transform)).toBe("matrix(-1, 0, 0, 1, 0, 0)");

    await copyAs.focus();
    await popup.keyboard.press("ArrowLeft");

    const submenu = popup.getByRole("menu").nth(1);

    await expect(submenu).toBeVisible();

    const [parent, child] = await Promise.all([menu.boundingBox(), submenu.boundingBox()]);

    expect(child!.x).toBeLessThan(parent!.x);

    // Back out the way it came: to the right.
    await popup.keyboard.press("ArrowRight");
    await expect(submenu).toBeHidden();
  });
});

test.describe("in French", () => {
  test.use({ locale: "fr" });

  test("speaks French, left to right", async ({ openPopup }) => {
    const popup = await openPopup();

    expect(await popup.evaluate(() => [document.documentElement.lang, document.documentElement.dir])).toEqual(["fr", "ltr"]);
    await expect(popup.getByRole("button", { name: "Enregistrer un nouvel extrait..." })).toBeVisible();
  });

  test("finds and fills in messages as the browser does, for a language picked", async ({ popup }) => {
    await expectSameAsBrowser(popup, "fr");
  });
});

test("finds and fills in messages as the browser does, for a language picked", async ({ popup }) => {
  await expectSameAsBrowser(popup, "en");
});

test("shows in the language picked in the settings, the browser's marked, until it's picked again", async ({ context, extensionId, popup, storage }) => {
  await popup.getByRole("button", { name: "Settings" }).click();

  const picker = popup.getByRole("dialog", { name: "Settings" }).getByRole("combobox", { name: "Language" });

  await expect(picker).toHaveValue("en");
  await expect(picker.locator("option[value='en']")).toHaveText("English (browser)");
  await expect(picker.locator("option[value='ar']")).toHaveText("العربية");

  // Picked: the popup opens again in it, on the settings.
  await picker.selectOption("fr");
  await expect(popup.locator("html")).toHaveAttribute("lang", "fr");

  const settings = popup.getByRole("dialog", { name: "Paramètres" });
  const choix = settings.getByRole("combobox", { name: "Langue" });

  await expect(settings).toBeVisible();
  await expect(choix).toHaveValue("fr");
  await expect(choix.locator("option[value='en']")).toHaveText("English (navigateur)");
  await expect.poll(async () => ((await storage("sync")).settings as { language?: unknown } | undefined)?.language).toBe("fr");

  // The rows' ages and the other pages follow it too.
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/import.html`);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { name: "Importer des extraits" })).toBeVisible();
  await page.close();

  // Back to the browser's: picking it follows the browser again.
  await choix.selectOption("en");
  await expect(popup.locator("html")).toHaveAttribute("lang", "en");
  await expect(popup.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await expect.poll(async () => ((await storage("sync")).settings as { language?: unknown } | undefined)?.language).toBeNull();
});

test("switches to a language picked on another device the first time the settings load", async ({ seed, openPopup }) => {
  await seed({ sync: { settings: { language: "de" } } });

  const popup = await openPopup();

  await expect(popup.locator("html")).toHaveAttribute("lang", "de");
  await expect(popup.getByRole("button", { name: "Neuen Clip speichern..." })).toBeVisible();
});

/**
 * Checks that every message the extension has, found and filled in the way
 * the popup does for a language picked in the settings, comes out as the
 * browser's own i18n gives it, in the browser's language.
 *
 * @param popup The popup.
 * @param locale The browser's language.
 * @returns Once checked.
 */
async function expectSameAsBrowser(popup: Page, locale: string): Promise<void> {
  const messages = JSON.parse(await readFile(resolve(import.meta.dirname, `../../.output/chrome-mv3/_locales/${locale}/messages.json`), "utf8")) as TMessages;
  const keys = Object.keys(messages);
  const subs = ["7", "<b>", "$x"];
  const browser = await popup.evaluate(([names, values]) => names.map(name => [chrome.i18n.getMessage(name), chrome.i18n.getMessage(name, values)]), [keys, subs] as const);

  expect(keys.length).toBeGreaterThan(200);
  expect(keys.map(key => [translate(messages, messages, key, []), translate(messages, messages, key, [subs])])).toEqual(browser);
}
