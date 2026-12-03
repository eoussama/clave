import type { Locator, Page } from "@playwright/test";

import { resolve } from "node:path";

import { expect, record, setPin, test } from "../tests/e2e/fixtures";



// Screenshots for `showcase/showcase.md`, the store images (`pnpm branding`)
// and the website. Run with `pnpm showcase`. Each scene is taken in light and
// in dark, and those tagged @languages in French and in Arabic too (the
// projects in config/playwright.showcase.config.ts), saved as
// `<scene>-<look>.png` at the popup's real size, with twice the pixels.
//
// The scenes find things the way a person would, by role and by name, or by
// the clips' own text, so they keep working as the popup's look changes; the
// ones taken in every language use the keyboard, which needs no names.

const OUT = import.meta.dirname;

/** The popup's clock, so relative times ("2h") and dates read the same whenever the shots are taken. */
const NOW = new Date(2026, 11, 3, 10, 0, 0);

/** A PIN for the sensitive clips. */
const PIN = "2468";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * A believable set of clips, one of each kind: a snippet and a color pinned
 * to the top, then an address, a link, some code, a password kept sensitive,
 * an email address and a card number, from minutes to days old. All made up.
 *
 * @returns What to put in browser sync.
 */
function sampleClips(): Record<string, unknown> {
  const clips: Array<[string, number, Record<string, unknown>]> = [
    ["Hi {?Name},\n\nHere's where the launch stands as of {date}: everything is on track for Friday.\n\nBest,\nSam", 2 * DAY, { t: "Status update", g: ["templates"], p: 1 }],
    ["#61A3BA", 5 * DAY, { t: "Brand teal", g: ["design"], p: 1 }],
    ["221B Baker Street\nLondon NW1 6XE", 3 * MINUTE, { t: "Office address" }],
    ["https://github.com/eoussama/clave", 12 * MINUTE, { t: "Clave on GitHub", g: ["work"] }],
    ["const total = items.reduce((sum, item) => sum + item.price, 0);", 18 * MINUTE, { t: "Cart total", g: ["dev"] }],
    ["Tr0ub4dor&3-correct-horse", 45 * MINUTE, { t: "Home Wi-Fi", s: 1 }],
    ["sam.rivera@example.com", 90 * MINUTE, { t: "Sam's email" }],
    ["4111 1111 1111 1111", 5 * HOUR, { t: "Test card", g: ["dev"] }],
  ];

  return Object.fromEntries(clips.map(([content, age, fields], index) => [
    `c:sample${String(index).padStart(4, "0")}`,
    record(content, NOW.getTime() - age, fields),
  ]));
}

/**
 * Waits for the popup to settle: two frames, so a transition about to start
 * has started, then every animation but endless loops done.
 *
 * @param page The popup.
 * @returns Once settled.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY || animation.playState !== "running"));
}

/**
 * Saves a screenshot of the popup once its fonts, pictures and animations
 * have settled, named after the scene and the look.
 *
 * @param page The popup.
 * @param scene The scene's name.
 * @param still Leaves the pointer where it is; otherwise it goes out of the way, so no hover look or tip shows.
 * @returns Once saved.
 */
async function shot(page: Page, scene: string, still = false): Promise<void> {
  if (!still) {
    await page.mouse.move(0, 0);
  }

  await page.evaluate(async () => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every(image => image.complete));
  await settle(page);
  await page.screenshot({ path: resolve(OUT, `${scene}-${test.info().project.name}.png`), animations: "disabled", caret: "hide" });
}

/**
 * Finds a clip's row by text it shows, in any language.
 *
 * @param page The popup.
 * @param text Its title, or part of its content.
 * @returns The row.
 */
function row(page: Page, text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

/**
 * Opens a clip's menu with a right-click on its row.
 *
 * @param page The popup.
 * @param text Text in the row.
 * @returns The menu.
 */
async function openMenu(page: Page, text: string): Promise<Locator> {
  await row(page, text).click({ button: "right", position: { x: 140, y: 20 } });

  const menu = page.getByRole("menu").first();

  await expect(menu).toBeVisible();

  return menu;
}

test.beforeEach(async ({ context, seed }) => {
  await context.clock.setFixedTime(NOW);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: sampleClips() });
});

test("home", { tag: "@languages" }, async ({ popup }) => {
  await expect(row(popup, "Office address")).toBeVisible();
  await shot(popup, "home");
});

test("menu", { tag: "@languages" }, async ({ popup }) => {
  // A right-click at the very start of the address's row, so the menu and its "Copy as" forms
  // open across the popup; then, from the keyboard, which reads the same in every language,
  // down to "Copy as" and into its forms (toward the end of the line: the left, in Arabic).
  const address = row(popup, "Office address");
  const box = (await address.boundingBox())!;
  const rtl = await popup.evaluate(() => document.dir === "rtl");

  await address.click({ button: "right", position: { x: rtl ? box.width - 6 : 6, y: 20 } });
  await expect(popup.getByRole("menu")).toBeVisible();
  // The menu finds its place first; its forms open beside it.
  await settle(popup);
  await popup.keyboard.press("ArrowDown");
  await popup.keyboard.press(rtl ? "ArrowLeft" : "ArrowRight");
  await expect(popup.getByRole("menu")).toHaveCount(2);
  // The pointer stays still: one that moves over the menu takes over from the keyboard.
  await shot(popup, "menu", true);
});

test("sort", async ({ popup }) => {
  await popup.getByRole("button", { name: /^Order/ }).click();
  await expect(popup.getByRole("menuitemradio").first()).toBeVisible();
  await shot(popup, "sort");
});

test("detail", async ({ popup }) => {
  await row(popup, "Cart total").getByRole("button", { name: "Open", exact: true }).click();
  await expect(popup.getByRole("dialog")).toBeVisible();
  await shot(popup, "detail");
});

test("qr", async ({ popup }) => {
  const menu = await openMenu(popup, "Clave on GitHub");

  await menu.getByRole("menuitem", { name: /QR/ }).click();
  await expect(popup.getByRole("dialog").locator("svg, canvas, img").first()).toBeVisible();
  await shot(popup, "qr");
});

test("snippet", async ({ popup }) => {
  await row(popup, "Status update").getByRole("button").first().click();

  const fill = popup.getByRole("dialog");

  await expect(fill).toBeVisible();
  await fill.getByRole("textbox").first().pressSequentially("Ada");
  await shot(popup, "snippet");
});

test("select", async ({ popup }) => {
  const menu = await openMenu(popup, "Cart total");

  await menu.getByRole("menuitem", { name: "Select" }).click();
  await row(popup, "Office address").getByRole("button").first().click();
  await row(popup, "Clave on GitHub").getByRole("button").first().click();
  await expect(popup.getByRole("toolbar")).toContainText("3");
  await shot(popup, "select");
});

test("undo", async ({ popup }) => {
  const menu = await openMenu(popup, "Cart total");

  await menu.getByRole("menuitem", { name: "Delete" }).click();
  await expect(popup.getByRole("button", { name: "Undo" })).toBeVisible();
  await shot(popup, "undo");
});

test("pin", async ({ popup, relock }) => {
  await setPin(popup, PIN);
  // Forgets the unlock that setting the PIN gave, as once its 15 minutes are up.
  await relock();
  await popup.reload();

  const wifi = row(popup, "Home Wi-Fi");

  await wifi.hover();
  await wifi.getByRole("button", { name: "Copy", exact: true }).click();

  const prompt = popup.getByRole("dialog", { name: /pin/i });

  await expect(prompt).toBeVisible();
  await prompt.getByRole("textbox").first().pressSequentially(PIN.slice(0, 2));
  await shot(popup, "pin");
});

test("settings", async ({ popup }) => {
  await setPin(popup, PIN);
  await popup.getByRole("button", { name: "Settings" }).click();

  const settings = popup.getByRole("dialog", { name: "Settings" });

  // The top: the scheme, how long clips are kept, and the sync space.
  await settings.getByRole("combobox", { name: "Delete clips after" }).selectOption({ label: "90 days" });
  await settings.getByRole("combobox", { name: "Delete sensitive clips after" }).selectOption({ label: "1 week" });
  // Back to the top, with no field focused.
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await settings.evaluate((dialog) => {
    for (const element of [dialog, ...dialog.querySelectorAll<HTMLElement>("*")]) {
      element.scrollTop = 0;
    }
  });
  await shot(popup, "settings");

  // Further down: the PIN that sensitive clips are encrypted with, and backups.
  await settings.getByText(/encrypted with your PIN/).evaluate(element => element.scrollIntoView({ block: "center" }));
  await shot(popup, "settings-pin");
});
