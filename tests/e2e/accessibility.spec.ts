import type { Page } from "@playwright/test";

import { Buffer } from "node:buffer";

import { AxeBuilder } from "@axe-core/playwright";

import { clipRows, expect, record, test } from "./fixtures";



// The part of the extension API used inside `worker.evaluate`.
declare const chrome: { storage: { session: { remove: (key: string) => Promise<void> } } };



/**
 * Runs axe on the popup, color contrast included, once transitions have
 * settled (the endless shine aside), so colors are measured as they end up.
 *
 * @param page The popup.
 * @returns The violations, by rule.
 */
async function violations(page: Page): Promise<Array<string>> {
  // Two frames first, so a transition that is about to start has started.
  await page.evaluate(async () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY || animation.playState !== "running"));

  const results = await new AxeBuilder({ page }).analyze();

  return results.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.target.join(" ")).join(", ")}`);
}

test("has no accessibility violations, empty or full", async ({ seed, openPopup }) => {
  const empty = await openPopup();

  expect(await violations(empty)).toEqual([]);

  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1, g: ["password"] }), "c:bbbbbbbbbb": record("Hello", 2) } });

  const full = await openPopup();

  await expect(clipRows(full)).toHaveCount(2);
  expect(await violations(full)).toEqual([]);
});

test("has no accessibility violations with a clip open, or a new one being written", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Hello", 1, { t: "Greeting", g: ["work"] }) } });

  const popup = await openPopup();

  await clipRows(popup).first().locator(".clip__open").click();
  await expect(popup.getByRole("dialog", { name: "Clip Detail" })).toBeVisible();
  expect(await violations(popup)).toEqual([]);

  await popup.keyboard.press("Escape");
  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await expect(popup.getByRole("dialog", { name: "Create Clip" })).toBeVisible();
  expect(await violations(popup)).toEqual([]);
});

test("works from the keyboard: open with Enter, focus stays in the dialog, Escape returns to the row", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Hello", 1, { t: "Greeting" }) } });

  const popup = await openPopup();
  const open = clipRows(popup).first().locator(".clip__open");

  await open.focus();
  await popup.keyboard.press("Enter");

  const dialog = popup.getByRole("dialog", { name: "Clip Detail" });

  await expect(dialog).toBeVisible();
  // Viewing, the fields are read-only, so the dialog itself takes focus.
  await expect(dialog).toBeFocused();

  for (let i = 0; i < 8; i++) {
    await popup.keyboard.press("Tab");
    expect(await dialog.evaluate(node => node.contains(document.activeElement))).toBe(true);
  }

  await popup.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(clipRows(popup).first().locator(".clip__open")).toBeFocused();
});

test("starts a new clip on its first field, and returns to the new clip action", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await expect(popup.getByPlaceholder("Optional title...")).toBeFocused();

  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("dialog")).toBeHidden();
  await expect(popup.getByRole("button", { name: /save a new clip/i })).toBeFocused();
});

test("has no accessibility violations on hover, with no match, or with an error", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1, g: ["password"] }) } });

  const popup = await openPopup();

  await clipRows(popup).first().hover();
  expect(await violations(popup)).toEqual([]);

  await popup.getByPlaceholder("Search...").fill("nothing like this");
  await expect(popup.getByText("No clips match your search.")).toBeVisible();
  expect(await violations(popup)).toEqual([]);
  await popup.getByPlaceholder("Search...").fill("");

  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByRole("button", { name: "Create" }).click();
  await expect(popup.getByText("Content is required")).toBeVisible();
  expect(await violations(popup)).toEqual([]);
});

test("has no accessibility violations in the shortcuts", async ({ popup }) => {
  await popup.getByRole("button", { name: "Keyboard shortcuts" }).click();
  await expect(popup.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  expect(await violations(popup)).toEqual([]);
});

test("has no accessibility violations in the settings and the PIN prompt", async ({ seed, openPopup, worker }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }) } });

  const popup = await openPopup();

  await popup.getByRole("button", { name: "Settings" }).click();

  const settings = popup.getByRole("dialog", { name: "Settings" });

  await expect(settings).toBeVisible();
  expect(await violations(popup)).toEqual([]);

  await settings.getByPlaceholder("New PIN", { exact: true }).fill("4821");
  await settings.getByPlaceholder("New PIN again").fill("4821");
  await settings.getByRole("button", { name: "Set PIN" }).click();
  await expect(settings.getByText("PIN set. Sensitive clips are locked.")).toBeVisible();
  expect(await violations(popup)).toEqual([]);

  await worker.evaluate(async () => chrome.storage.session.remove("unlockedUntil"));
  await popup.reload();

  const row = clipRows(popup).first();

  await row.hover();
  await row.getByRole("button", { name: "Copy" }).click();
  await expect(popup.getByRole("dialog", { name: "Enter your PIN" })).toBeVisible();
  expect(await violations(popup)).toEqual([]);
});

test("has no accessibility violations on the import page", async ({ context, extensionId }) => {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/import.html`);
  await expect(page.getByRole("heading", { name: "Import clips" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.locator("input[type=file]").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "clave", version: 1, clips: [{ id: "a", content: "x" }] })) });
  await expect(page.getByText("1 clip in this Clave backup.")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("has no accessibility violations on a phone, in either scheme", async ({ context, extensionId, seed }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("A clip on a phone", 1, { t: "Phone", g: ["mobile"] }) } });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  // As Firefox for Android says it is.
  await cdp.send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Android 14; Mobile; rv:142.0) Gecko/142.0 Firefox/142.0" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(clipRows(page)).toHaveCount(1);
  expect(await violations(page)).toEqual([]);

  await page.emulateMedia({ colorScheme: "dark" });
  expect(await violations(page)).toEqual([]);

  await clipRows(page).first().locator(".clip__open").click();
  await expect(page.getByRole("dialog", { name: "Clip Detail" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
