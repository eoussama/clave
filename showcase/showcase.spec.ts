import type { Locator, Page } from "@playwright/test";

import { resolve } from "node:path";

import { expect, openClip, record, setPin, test } from "../tests/e2e/fixtures";



// Screenshots for `showcase/showcase.md`, the store images (`pnpm branding`)
// and the website. Run with `pnpm showcase`. Each scene is taken in light and
// in dark (the projects in config/playwright.showcase.config.ts), saved as
// `<scene>-<scheme>.png` at the popup's real size, with twice the pixels.
//
// The scenes find things the way a person would, by role and by name, so
// they keep working as the popup's look changes.

const OUT = import.meta.dirname;

/** The popup's clock, so relative times ("2h") and dates read the same whenever the shots are taken. */
const NOW = new Date(2026, 11, 3, 10, 0, 0);

/** A PIN for the sensitive clips. */
const PIN = "2468";

/**
 * A believable set of clips: a link, an email address, a number, a password
 * kept sensitive, a reply template, a command and an address, from minutes
 * to days old.
 *
 * @returns What to put in browser sync.
 */
function sampleClips(): Record<string, unknown> {
  const clips: Array<[string, number, Record<string, unknown>]> = [
    ["https://github.com/eoussama/clave", 2, { t: "Clave on GitHub", g: ["work"] }],
    ["sam.rivera@example.com", 14, { t: "Sam's email" }],
    ["Tr0ub4dor&3-correct-horse", 45, { t: "Home Wi-Fi", s: 1 }],
    ["4111 1111 1111 1111", 90, { t: "Test card", g: ["dev"] }],
    ["Thanks for reaching out! I'll get back to you by Friday with the full numbers.\n\nBest,\nSam", 60 * 5, { t: "Reply template", g: ["email", "templates"] }],
    ["git log --oneline --graph --decorate", 60 * 26, { g: ["dev", "git"] }],
    ["221B Baker Street, London NW1 6XE", 60 * 24 * 3, { t: "Office address" }],
  ];

  return Object.fromEntries(clips.map(([content, minutesAgo, fields], index) => [
    `c:sample${String(index).padStart(4, "0")}`,
    record(content, NOW.getTime() - minutesAgo * 60_000, fields),
  ]));
}

/**
 * Saves a screenshot of the popup once its fonts, pictures and animations
 * have settled, named after the scene and the color scheme.
 *
 * @param page The popup.
 * @param scene The scene's name.
 * @returns Once saved.
 */
async function shot(page: Page, scene: string): Promise<void> {
  // The pointer out of the way, so no hover look or tip shows.
  await page.mouse.move(0, 0);
  await page.evaluate(async () => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every(image => image.complete));
  // Two frames, so a transition about to start has started, then everything but endless loops done.
  await page.evaluate(async () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY || animation.playState !== "running"));
  await page.screenshot({ path: resolve(OUT, `${scene}-${test.info().project.name}.png`), animations: "disabled", caret: "hide" });
}

/**
 * Finds a clip's row by text it shows.
 *
 * @param page The popup.
 * @param text Its title, or part of its content.
 * @returns The row.
 */
function row(page: Page, text: string): Locator {
  return page.getByRole("list", { name: "Clips" }).getByRole("listitem").filter({ hasText: text });
}

test.beforeEach(async ({ context, seed }) => {
  await context.clock.setFixedTime(NOW);
  await seed({ sync: sampleClips() });
});

test("home", async ({ popup }) => {
  await expect(row(popup, "Office address")).toBeVisible();
  await shot(popup, "home");
});

test("search", async ({ popup }) => {
  await popup.getByRole("searchbox").fill("dev");
  await expect(row(popup, "Sam's email")).toBeHidden();
  await shot(popup, "search");
});

test("create", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  const dialog = popup.getByRole("dialog");

  await dialog.getByRole("textbox").first().fill("Launch notes");
  await dialog.locator("textarea").first().fill("https://clave.ouss.es");
  await expect(dialog.getByText(/tagged as/i)).toBeAttached();
  await shot(popup, "create");
});

test("detail", async ({ popup }) => {
  await openClip(row(popup, "Reply template"));
  await expect(popup.getByRole("dialog")).toBeVisible();
  await shot(popup, "detail");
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
  await popup.getByRole("button", { name: "Settings" }).click();
  await expect(popup.getByRole("dialog")).toBeVisible();
  await shot(popup, "settings");
});

test("shortcuts", async ({ popup }) => {
  await popup.getByRole("button", { name: /keyboard shortcuts/i }).click();
  await expect(popup.getByRole("dialog")).toBeVisible();
  await shot(popup, "shortcuts");
});
