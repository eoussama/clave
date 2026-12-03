import { clipRows, expect, record, test } from "./fixtures";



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
});
