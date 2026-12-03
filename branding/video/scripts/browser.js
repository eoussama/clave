import { Buffer } from "node:buffer";

import { chromium } from "playwright-core";

import { serve } from "./serve.js";



/**
 * Opens the composition, ready to seek: the server, a browser, and pages on it.
 *
 * @param {number} count How many pages (render workers).
 * @returns {Promise<{ pages: Array<import("playwright-core").Page>, info: { fps: number, duration: number, width: number, height: number }, close: () => Promise<void> }>} The pages, the trailer's settings, and how to close it all.
 */
export async function open(count = 1) {
  const server = await serve();
  // The GPU is used where there is one; Chromium falls back to software otherwise.
  const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--disable-lcd-text", "--font-render-hinting=none", "--hide-scrollbars"] });
  const pages = await Promise.all(Array.from({ length: count }, async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

    page.on("pageerror", error => console.error(`page error: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") {
        console.error(`console: ${message.text()}`);
      }
    });
    await page.goto(`${server.url}?render`);
    await page.evaluate(async () => window.trailer.ready);

    return page;
  }));
  const info = await pages[0].evaluate(() => ({ fps: window.trailer.fps, duration: window.trailer.duration, width: window.trailer.width, height: window.trailer.height }));

  return {
    pages,
    info,
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}

/**
 * Shows a time and captures the frame.
 *
 * @param {import("playwright-core").Page} page The page.
 * @param {import("playwright-core").CDPSession} cdp Its DevTools session.
 * @param {number} t The time, in seconds.
 * @returns {Promise<Buffer>} The frame, as PNG.
 */
export async function capture(page, cdp, t) {
  await page.evaluate(time => window.trailer.seek(time), t);

  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });

  return Buffer.from(data, "base64");
}
