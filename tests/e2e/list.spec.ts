import type { Page } from "@playwright/test";

import { clipRows, expect, openClip, record, shownContents, test } from "./fixtures";



/**
 * Opens a clip's menu with a right-click on its row.
 *
 * @param page The popup.
 * @param text Text in the row.
 * @returns Once open.
 */
async function openMenu(page: Page, text: string): Promise<void> {
  // A menu just closed may still be fading out, slow machines (CI) taking longer.
  await expect(page.getByRole("menu")).toHaveCount(0);
  await clipRows(page).filter({ hasText: text }).click({ button: "right", position: { x: 120, y: 20 } });
  await expect(page.getByRole("menu")).toBeVisible();
}

// Windows keeps line breaks in the clipboard as CR LF.
const clipboard = async (page: Page): Promise<string> => (await page.evaluate(async () => navigator.clipboard.readText())).replaceAll("\r\n", "\n");

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("opens a clip's menu on a right-click, and copies it in another form from there", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("  Mixed Case words  ", 1), "c:bbbbbbbbbb": record("{\"a\":1}", 2) } });

  const popup = await openPopup();

  await openMenu(popup, "Mixed Case");
  await popup.getByRole("menuitem", { name: "Copy as" }).click();
  await popup.getByRole("menuitem", { name: "UPPERCASE" }).click();
  await expect.poll(async () => clipboard(popup)).toBe("  MIXED CASE WORDS  ");
  await expect(popup.getByRole("menu")).toHaveCount(0);

  // From the keyboard: the menu key on the focused row, then arrows and Enter.
  await clipRows(popup).filter({ hasText: "{" }).locator(".clip__main").focus();
  await popup.keyboard.press("Shift+F10");
  await expect(popup.getByRole("menu")).toBeVisible();
  await popup.keyboard.press("ArrowDown");
  await popup.keyboard.press("ArrowRight");
  await expect(popup.getByRole("menuitem", { name: "UPPERCASE" })).toBeFocused();
  await popup.keyboard.press("End");
  await expect(popup.getByRole("menuitem", { name: "Pretty JSON" })).toBeFocused();
  await popup.keyboard.press("Enter");
  await expect.poll(async () => clipboard(popup)).toBe("{\n  \"a\": 1\n}");

  // Escape closes it and hands focus back to the row.
  await openMenu(popup, "Mixed Case");
  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("menu")).toHaveCount(0);
  await expect(clipRows(popup).filter({ hasText: "Mixed Case" }).locator(".clip__main")).toBeFocused();
});

test("shows a clip copied from its menu as copied on its row, with the pointer off the row", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Hello", 1) } });

  const popup = await openPopup();

  await openMenu(popup, "Hello");
  await popup.mouse.move(190, 8);

  const row = clipRows(popup).first();
  // Watched from the page, as the check only shows for a second: the copied button, fully shown.
  const shown = row.evaluate(async element => new Promise<boolean>((resolve) => {
    const controls = element.querySelector(".clip__controls")!;
    const look = (): void => {
      if (element.querySelector("[aria-label='Copied']") !== null && getComputedStyle(controls).opacity === "1") {
        resolve(true);
      }
      else {
        requestAnimationFrame(look);
      }
    };

    setTimeout(resolve, 3_000, false);
    look();
  }));

  await expect(popup.getByRole("menuitem", { name: "Copy", exact: true })).toBeFocused();
  await popup.keyboard.press("Enter");
  expect(await shown).toBe(true);
  await expect.poll(async () => clipboard(popup)).toBe("Hello");

  // Then the buttons go, as they do once the pointer leaves.
  await expect(row.locator(".clip__controls")).toHaveCSS("opacity", "0");
});

test("pins a clip to the top from its menu, and unpins it, without counting it as an edit", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Older", 1), "c:bbbbbbbbbb": record("Newer", 2) } });

  const popup = await openPopup();

  await openMenu(popup, "Older");
  await popup.getByRole("menuitem", { name: "Pin to top" }).click();
  await expect.poll(async () => shownContents(popup)).toEqual(["Older", "Newer"]);
  await expect(clipRows(popup).first()).toContainText("Pinned");
  await expect.poll(async () => (await storage("sync"))["c:aaaaaaaaaa"]).toMatchObject({ p: 1, u: 1 });

  await openMenu(popup, "Older");
  await popup.getByRole("menuitem", { name: "Unpin" }).click();
  await expect.poll(async () => shownContents(popup)).toEqual(["Newer", "Older"]);
});

test("orders the list as picked, on every device", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Banana", 1), "c:bbbbbbbbbb": record("apple", 2), "c:cccccccccc": record("Cherry", 3) } });

  const popup = await openPopup();

  expect(await shownContents(popup)).toEqual(["Cherry", "apple", "Banana"]);

  await popup.getByRole("button", { name: /^Order/ }).click();
  await popup.getByRole("menuitemradio", { name: "By title" }).click();
  await expect.poll(async () => shownContents(popup)).toEqual(["apple", "Banana", "Cherry"]);
  await expect.poll(async () => (await storage("sync")).settings).toMatchObject({ sort: "title" });

  await popup.getByRole("button", { name: /^Order/ }).click();
  await expect(popup.getByRole("menuitemradio", { name: "By title" })).toHaveAttribute("aria-checked", "true");
  await popup.getByRole("menuitemradio", { name: "Oldest first" }).click();
  await expect.poll(async () => shownContents(popup)).toEqual(["Banana", "apple", "Cherry"]);
});

test("moves a clip by dragging its tile, into the user's own order, without copying it", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Third", 1), "c:bbbbbbbbbb": record("Second", 2), "c:cccccccccc": record("First", 3) } });

  const popup = await openPopup();

  await popup.evaluate(async () => navigator.clipboard.writeText("untouched"));

  const tile = clipRows(popup).filter({ hasText: "Third" }).locator(".clip__badge");
  const box = (await tile.boundingBox())!;
  const rowHeight = (await clipRows(popup).first().boundingBox())!.height;

  await popup.mouse.move(box.x + 10, box.y + 10);
  await popup.mouse.down();
  await popup.mouse.move(box.x + 10, box.y + 10 - rowHeight * 2, { steps: 12 });
  await popup.mouse.up();

  await expect.poll(async () => shownContents(popup)).toEqual(["Third", "First", "Second"]);
  await expect.poll(async () => (await storage("sync")).settings).toMatchObject({ sort: "custom" });
  await expect.poll(async () => typeof ((await storage("sync"))["c:aaaaaaaaaa"] as { o?: number }).o).toBe("number");
  expect(await clipboard(popup)).toBe("untouched");

  // It stays put once the popup opens again.
  await popup.reload();
  await expect.poll(async () => shownContents(popup)).toEqual(["Third", "First", "Second"]);
});

test("moves the focused clip with Alt + arrows, keeping focus on it", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Third", 1), "c:bbbbbbbbbb": record("Second", 2), "c:cccccccccc": record("First", 3) } });

  const popup = await openPopup();
  const first = clipRows(popup).filter({ hasText: "First" }).locator(".clip__main");

  await first.focus();
  await popup.keyboard.press("Alt+ArrowDown");
  await expect.poll(async () => shownContents(popup)).toEqual(["Second", "First", "Third"]);
  await expect(first).toBeFocused();
  await popup.keyboard.press("Alt+ArrowDown");
  await expect.poll(async () => shownContents(popup)).toEqual(["Second", "Third", "First"]);
  await expect(first).toBeFocused();
  // Already last: nothing moves.
  await popup.keyboard.press("Alt+ArrowDown");
  await expect.poll(async () => shownContents(popup)).toEqual(["Second", "Third", "First"]);
});

test("picks clips to delete them together, and puts them back on Undo", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("One", 1), "c:bbbbbbbbbb": record("Two", 2), "c:cccccccccc": record("Three", 3) } });

  const popup = await openPopup();

  await openMenu(popup, "One");
  await popup.getByRole("menuitem", { name: "Select" }).click();
  await clipRows(popup).filter({ hasText: "Two" }).locator(".clip__main").click();

  const bar = popup.getByRole("toolbar", { name: "Picked clips" });

  await expect(bar).toContainText("2 picked");

  // Each of its buttons says what it does.
  for (const name of ["Copy them", "Pin or unpin them", "Export them", "Delete them", "Done"]) {
    await bar.getByRole("button", { name }).hover();
    // The one before may still be fading out.
    await expect(bar.getByRole("tooltip", { name })).toBeVisible();
  }

  await bar.getByRole("button", { name: "Delete them" }).click();
  await expect.poll(async () => shownContents(popup)).toEqual(["Three"]);
  await expect(bar).toHaveCount(0);

  await popup.locator(".toast").getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => shownContents(popup)).toEqual(["Three", "Two", "One"]);

  // Ctrl + click picks too; Escape stops picking.
  await clipRows(popup).filter({ hasText: "Three" }).locator(".clip__main").click({ modifiers: ["Control"] });
  await expect(bar).toContainText("1 picked");
  await popup.keyboard.press("Escape");
  await expect(bar).toHaveCount(0);
});

test("keeps clips for the time picked in the settings, on every device", async ({ openPopup, storage }) => {
  const popup = await openPopup();

  await popup.getByRole("button", { name: "Settings" }).click();

  const settings = popup.getByRole("dialog", { name: "Settings" });

  await settings.getByRole("combobox", { name: "Delete clips after" }).selectOption({ label: "30 days" });
  await expect.poll(async () => (await storage("sync")).settings).toMatchObject({ expireDays: 30 });
  await settings.getByRole("combobox", { name: "Delete sensitive clips after" }).selectOption({ label: "1 day" });
  await expect.poll(async () => (await storage("sync")).settings).toMatchObject({ expireDays: 30, expireSensitiveDays: 1 });
});

test("brings a clip saved again back to the top instead of keeping it twice", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Again", 1), "c:bbbbbbbbbb": record("Other", 2) } });

  const popup = await openPopup();

  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByPlaceholder("Enter the content to save...").fill("Again");
  await popup.getByRole("button", { name: "Create" }).click();

  await expect.poll(async () => shownContents(popup)).toEqual(["Again", "Other"]);
});

test("asks for a snippet's fields as it's copied, filling the date in", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Hi {?Name}, see you {date}.", 1) } });

  const popup = await openPopup();

  await expect(clipRows(popup).first().locator(".clip__badge--snippet")).toBeVisible();
  await clipRows(popup).first().locator(".clip__main").click();

  const fill = popup.getByRole("dialog", { name: "Fill In" });

  await fill.getByPlaceholder("Name").fill("Ada");
  await expect(fill.locator(".fill__preview")).toContainText("Hi Ada, see you ");
  await fill.getByRole("button", { name: "Copy" }).click();

  await expect(fill).toBeHidden();
  await expect.poll(async () => clipboard(popup)).toMatch(/^Hi Ada, see you \S.+\.$/u);
  await expect.poll(async () => clipboard(popup)).not.toContain("{date}");
});

test("shows a clip as a QR code from its menu, and colors and code at a glance", async ({ seed, openPopup }) => {
  await seed({ sync: {
    "c:aaaaaaaaaa": record("https://clave.ouss.es", 1),
    "c:bbbbbbbbbb": record("#61A3BA", 2),
    "c:cccccccccc": record("const x = (a) => {\n  return a;\n};", 3),
  } });

  const popup = await openPopup();

  await expect(clipRows(popup).filter({ hasText: "#61A3BA" }).locator(".clip__badge--color")).toHaveCSS("background-image", /rgb\(97, 163, 186\)/u);
  const code = clipRows(popup).filter({ hasText: "const x" }).locator(".clip__content--code");

  await expect(code).toBeVisible();
  // In a monospace font, not the text's.
  expect(await code.evaluate(element => getComputedStyle(element).fontFamily)).toMatch(/^ui-monospace/u);

  // And in its detail.
  await openClip(clipRows(popup).filter({ hasText: "const x" }));
  expect(await popup.getByRole("dialog", { name: "Clip Detail" }).locator("textarea").evaluate(element => getComputedStyle(element).fontFamily)).toMatch(/^ui-monospace/u);
  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("dialog", { name: "Clip Detail" })).toBeHidden();

  await openMenu(popup, "clave.ouss.es");
  await popup.getByRole("menuitem", { name: "Show QR code" }).click();

  const qr = popup.getByRole("dialog", { name: "QR Code" });

  await expect(qr.getByRole("img", { name: "QR code of https://clave.ouss.es" })).toBeVisible();
  await popup.keyboard.press("Escape");
  await expect(qr).toBeHidden();
});
