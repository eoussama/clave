import type { Page } from "@playwright/test";

import { AxeBuilder } from "@axe-core/playwright";

import { clipRows, expect, record, test } from "./fixtures";



/**
 * Runs axe on the popup. Color contrast is left out: Clave's pale palette
 * (light labels on tinted fields) is part of its look, and is tracked apart.
 *
 * @param page The popup.
 * @returns The violations, by rule.
 */
async function violations(page: Page): Promise<Array<string>> {
  const results = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();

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
