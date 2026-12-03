// Captures the extension's real interface for the trailer: the popup (capture/), built from the
// extension's own components, is put in each state the trailer shows, and its markup is copied as
// drawn, with its theme's tokens and the compiled styles. The trailer animates these copies, so they
// look exactly like the extension and still move on the trailer's own timeline.
//
//   pnpm capture     writes .render/capture/ui.json, and a screenshot of each state beside it

import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import process from "node:process";
import { chromium } from "playwright-core";

import { serveCapture } from "./vite.js";



const OUT = resolve(import.meta.dirname, "../.render/capture");

/**
 * Prints a line.
 *
 * @param {string} line The line.
 */
function log(line = "") {
  process.stdout.write(`${line}\n`);
}

/**
 * The row of a clip.
 *
 * @param {import("playwright-core").Page} page The page.
 * @param {string} id The clip's ID.
 * @returns {import("playwright-core").Locator} Its row.
 */
function row(page, id) {
  return page.locator(`[data-clip-id="${id}"]`);
}

/**
 * Opens a clip's menu, and an item of it.
 *
 * @param {import("playwright-core").Page} page The page.
 * @param {string} id The clip's ID.
 * @param {string} [item] The item to click, by its label.
 * @returns {Promise<void>} Once done.
 */
async function menu(page, id, item) {
  await row(page, id).click({ button: "right" });

  if (item !== undefined) {
    await page.getByRole("menuitem", { name: item, exact: true }).click();
  }
}

/** The moment the popup is captured at: what its ages, dates and filled-in snippets count from. */
const CLOCK = new Date("2026-12-03T15:30:00");

/** The order after the drag in bar 6: the Config clip moved up under the pinned one. */
const AFTER = {
  sort: "custom",
  patch: { config: { order: 1 }, teal: { order: 2 }, reply: { order: 3 }, wifi: { order: 4 }, tagline: { order: 5 }, maya: { order: 6 }, phone: { order: 7 } },
};

/**
 * The states the trailer shows: how each is set up, and what's done to reach it.
 *
 * @type {Array<{ name: string, setup?: object, act?: (page: import("playwright-core").Page) => Promise<void> }>}
 */
const STATES = [
  // The list, in the order clips were saved: bars 2 to 5.
  { name: "list" },
  // A click on a row copies it: its copy button turns into a check.
  { name: "copied", act: async page => row(page, "teal").locator(".clip__main").click() },
  // A row's detail, opened from the button beside copy.
  {
    name: "detail",
    act: async (page) => {
      await row(page, "roadmap").hover();
      await row(page, "roadmap").locator(".clip__control--open button").click();
    },
  },
  // A sensitive clip asks for the PIN, then is copied.
  { name: "pin", act: async page => row(page, "wifi").locator(".clip__main").click() },
  {
    name: "pin-typed",
    act: async (page) => {
      await row(page, "wifi").locator(".clip__main").click();
      await page.keyboard.type("1234");
    },
  },
  { name: "pin-copied", setup: { locked: false }, act: async page => row(page, "wifi").locator(".clip__main").click() },
  // A clip's menu, then its Copy as.
  { name: "menu-config-base", act: async page => menu(page, "config") },
  {
    name: "menu-config",
    act: async (page) => {
      await menu(page, "config");
      await page.getByRole("menuitem", { name: "Copy as", exact: true }).hover();
      await page.waitForTimeout(400);
    },
  },
  // In your own order, ready to drag: bar 6.
  { name: "custom", setup: { sort: "custom" } },
  // After the drag, the Config clip moved up: bars 7 to 11.
  { name: "list-after", setup: AFTER },
  { name: "snippet", setup: AFTER, act: async page => row(page, "reply").locator(".clip__main").click() },
  {
    name: "snippet-typed",
    setup: AFTER,
    act: async (page) => {
      await row(page, "reply").locator(".clip__main").click();
      await page.keyboard.type("Maya");
    },
  },
  { name: "qr", setup: AFTER, act: async page => menu(page, "roadmap", "Show QR code") },
  { name: "list-dark", setup: { ...AFTER, theme: "dark" } },
  ...["fr", "es", "de", "it", "pt_BR", "ar"].map(locale => ({ name: `dark-${locale}`, setup: { ...AFTER, theme: "dark", locale } })),
];

/**
 * Copies the popup as drawn: its markup (with what's typed into fields), its scheme's tokens, and
 * the page's text styles, which the trailer puts back around it.
 *
 * @returns {{ html: string, vars: Record<string, string>, body: Record<string, string>, dir: string, lang: string }} The copy.
 */
function snapshot() {
  for (const input of document.querySelectorAll("input")) {
    input.setAttribute("value", input.value);
  }

  for (const area of document.querySelectorAll("textarea")) {
    area.textContent = area.value;
  }

  const root = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body);
  const vars = {};

  for (const name of root) {
    if (name.startsWith("--")) {
      vars[name] = root.getPropertyValue(name).trim();
    }
  }

  return {
    html: document.querySelector("#app").innerHTML.replaceAll("src=\"/images/", "src=\"/public/images/"),
    vars,
    body: Object.fromEntries(["color", "font-family", "font-size", "font-weight", "line-height", "background-color"].map(name => [name, body.getPropertyValue(name)])),
    dir: document.documentElement.dir,
    lang: document.documentElement.lang,
  };
}

/**
 * The compiled styles: fonts and keyframes as they are, the rest to be scoped to the copies.
 *
 * @returns {{ top: Array<string>, scoped: Array<string> }} The rules.
 */
function styles() {
  const top = [];
  const scoped = [];

  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSFontFaceRule) {
        // The fonts, from the repository's own copy of the package.
        top.push(rule.cssText.replaceAll(/url\("?[^)"]*\/@fontsource\/open-sans\/files\/([^)"]+)"?\)/g, "url(\"/node_modules/@fontsource/open-sans/files/$1\")"));
      }
      else if (rule instanceof CSSKeyframesRule) {
        top.push(rule.cssText);
      }
      else {
        scoped.push(rule.cssText);
      }
    }
  }

  return { top, scoped };
}

/**
 * Captures every state.
 *
 * @returns {Promise<void>} Once written.
 */
export async function capture() {
  const vite = await serveCapture();
  const browser = await chromium.launch({ args: ["--force-color-profile=srgb"] });
  const page = await browser.newPage({ viewport: { width: 380, height: 520 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  const shots = {};

  page.on("pageerror", error => console.error(`capture page: ${error.message}`));
  // One moment for every capture, so the times and dates the popup shows never change.
  await page.clock.setFixedTime(CLOCK);
  await mkdir(OUT, { recursive: true });
  await page.goto(vite.url);
  await page.evaluate(async () => document.fonts.ready);

  for (const state of STATES) {
    await page.evaluate(setup => window.capture.show(setup), state.setup ?? {});
    await page.mouse.move(0, 0);
    await page.waitForTimeout(150);
    await state.act?.(page);
    await page.waitForTimeout(250);

    if (state.name !== "menu-config" && state.name !== "menu-config-base") {
      await page.mouse.move(379, 519);
      await page.waitForTimeout(200);
    }
    shots[state.name] = await page.evaluate(snapshot);
    await page.screenshot({ path: join(OUT, `${state.name}.png`) });
  }

  const css = await page.evaluate(styles);

  await writeFile(join(OUT, "ui.json"), JSON.stringify({ css, shots }));
  await browser.close();
  await vite.close();
  log(`Captured ${STATES.length} states of the popup: ${OUT}`);
}

if (import.meta.main) {
  await capture();
}
