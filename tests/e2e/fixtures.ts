import type { BrowserContext, Locator, Page, Worker } from "@playwright/test";

import { resolve } from "node:path";

import { AxeBuilder } from "@axe-core/playwright";
import { test as base, chromium, expect } from "@playwright/test";



const EXTENSION_PATH = resolve(import.meta.dirname, "../../.output/chrome-mv3");

type TStorage = Record<string, unknown>;

// The part of the extension API used inside `worker.evaluate` callbacks, which run in the service worker.
declare const chrome: {
  storage: Record<"sync" | "local", {
    get: (keys: null) => Promise<TStorage>;
    set: (items: TStorage) => Promise<void>;
  }> & { session: { remove: (keys: string | Array<string>) => Promise<void> } };
};

type TFixtures = {
  context: BrowserContext;
  worker: Worker;
  extensionId: string;
  /** Opens a new popup page, as if the toolbar icon was clicked, once its clips have loaded. */
  openPopup: () => Promise<Page>;
  popup: Page;
  /** Reads a storage area through the extension's service worker. */
  storage: (area: "sync" | "local") => Promise<TStorage>;
  /** Writes to storage areas before the popup opens. */
  seed: (data: { sync?: TStorage; local?: TStorage }) => Promise<void>;
  /** Forgets the PIN unlock, as once its 15 minutes are up. */
  relock: () => Promise<void>;
};

export const test = base.extend<TFixtures>({
  // A fresh browser profile per test, with the built extension loaded.
  context: async ({ contextOptions, locale }, use) => {
    const context = await chromium.launchPersistentContext("", {
      ...contextOptions,
      channel: "chromium",
      locale,
      // The browser's own language too: the extension's messages follow it, not the page's locale.
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`, ...(locale === undefined ? [] : [`--lang=${locale}`])],
    });

    await use(context);
    await context.close();
  },

  worker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker"));
  },

  extensionId: async ({ worker }, use) => {
    await use(new URL(worker.url()).host);
  },

  openPopup: async ({ context, extensionId }, use) => {
    const errors: Array<string> = [];

    await use(async () => {
      const page = await context.newPage();

      page.on("pageerror", error => errors.push(error.message));
      // The popup's real size (style/reset/_sizing.scss).
      await page.setViewportSize({ width: 380, height: 520 });
      await page.goto(`chrome-extension://${extensionId}/popup.html`);
      // The new clip action, in whatever language the popup speaks.
      await expect(page.locator(".add__box")).toBeVisible();

      return page;
    });

    expect(errors, "uncaught errors in the popup").toEqual([]);
  },

  popup: async ({ openPopup }, use) => {
    await use(await openPopup());
  },

  relock: async ({ worker }, use) => {
    await use(async () => worker.evaluate(async () => chrome.storage.session.remove(["unlockedUntil", "vaultKey"])));
  },

  storage: async ({ worker }, use) => {
    await use(async area => worker.evaluate(async name => chrome.storage[name].get(null), area));
  },

  seed: async ({ worker }, use) => {
    await use(async ({ sync = {}, local = {} }) => {
      await worker.evaluate(async ([syncItems, localItems]) => {
        await chrome.storage.sync.set(syncItems);
        await chrome.storage.local.set(localItems);
      }, [sync, local] as const);
    });
  },
});

export { expect };

/**
 * The rows of the clip list.
 *
 * @param page The popup.
 * @returns The rows.
 */
export function clipRows(page: Page): Locator {
  return page.locator(".clips-items .clips-item:not(.clips-item--none)");
}

/**
 * Opens a clip's detail from the open button of its row (a click on the row copies it).
 *
 * @param row The clip's row.
 * @returns Once clicked.
 */
export async function openClip(row: Locator): Promise<void> {
  await row.getByRole("button", { name: "Open", exact: true }).click();
}

/**
 * Lists the clip contents shown in the popup, in order.
 *
 * @param page The popup.
 * @returns The contents.
 */
export async function shownContents(page: Page): Promise<Array<string>> {
  return page.locator(".clips-items .clip__content").allInnerTexts();
}

/**
 * Builds a stored clip record, as the extension writes it.
 *
 * @param content The content.
 * @param createdAt When it was created.
 * @param extra Other record fields.
 * @returns The record.
 */
export function record(content: string, createdAt: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { b: content, c: createdAt, u: createdAt, ...extra };
}

/**
 * Sets a PIN through the settings.
 *
 * @param page The popup.
 * @param pin The PIN.
 * @returns Once set and the settings closed.
 */
export async function setPin(page: Page, pin: string): Promise<void> {
  await page.getByRole("button", { name: "Settings" }).click();

  const settings = page.getByRole("dialog", { name: "Settings" });

  await settings.getByPlaceholder("New PIN", { exact: true }).fill(pin);
  await settings.getByPlaceholder("New PIN again").fill(pin);
  await settings.getByRole("button", { name: "Set PIN" }).click();
  await expect(settings.getByText("PIN set. Sensitive clips are locked.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
}

/**
 * Runs axe on the popup, color contrast included, once transitions have
 * settled (the endless shine aside), so colors are measured as they end up.
 *
 * @param page The popup.
 * @returns The violations, by rule.
 */
export async function violations(page: Page): Promise<Array<string>> {
  // Two frames first, so a transition that is about to start has started.
  await page.evaluate(async () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY || animation.playState !== "running"));

  const results = await new AxeBuilder({ page }).analyze();

  return results.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.target.join(" ")).join(", ")}`);
}
