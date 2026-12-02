import type { Page } from "@playwright/test";

import { clipRows, expect, record, test } from "./fixtures";



// The part of the extension API used inside `worker.evaluate`.
declare const chrome: { storage: { session: { remove: (key: string) => Promise<void> } } };



/**
 * Sets a PIN through the settings.
 *
 * @param page The popup.
 * @param pin The PIN.
 * @returns Once set and the settings closed.
 */
async function setPin(page: Page, pin: string): Promise<void> {
  await page.getByRole("button", { name: "Settings" }).click();

  const settings = page.getByRole("dialog", { name: "Settings" });

  await settings.getByPlaceholder("New PIN", { exact: true }).fill(pin);
  await settings.getByPlaceholder("New PIN again").fill(pin);
  await settings.getByRole("button", { name: "Set PIN" }).click();
  await expect(settings.getByText("PIN set. Sensitive clips are locked.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
}

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("asks for the PIN before a sensitive clip is copied, and never uses a browser prompt", async ({ seed, openPopup, worker }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }) } });

  const popup = await openPopup();
  const dialogs: Array<string> = [];

  popup.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });

  await setPin(popup, "4821");

  // The unlock from setting the PIN is forgotten, as after the 15 minutes.
  await worker.evaluate(async () => chrome.storage.session.remove("unlockedUntil"));
  await popup.reload();
  await expect(clipRows(popup)).toHaveCount(1);

  const row = clipRows(popup).first();

  await row.hover();
  await row.getByRole("button", { name: "Copy" }).click();

  const prompt = popup.getByRole("dialog", { name: "Enter your PIN" });

  await expect(prompt).toBeVisible();
  await prompt.getByPlaceholder("PIN").fill("0000");
  await prompt.getByRole("button", { name: "Unlock" }).click();
  await expect(prompt.getByText("Wrong PIN")).toBeVisible();

  await prompt.getByPlaceholder("PIN").fill("4821");
  await prompt.getByPlaceholder("PIN").press("Enter");
  await expect(prompt).toBeHidden();
  await expect.poll(async () => popup.evaluate(async () => navigator.clipboard.readText())).toBe("hunter2");

  expect(dialogs).toEqual([]);
});

test("keeps a sensitive clip's content hidden in its detail until revealed with the PIN", async ({ seed, openPopup, worker }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }) } });

  const popup = await openPopup();

  await setPin(popup, "4821");
  await worker.evaluate(async () => chrome.storage.session.remove("unlockedUntil"));
  await popup.reload();

  await clipRows(popup).first().locator(".clip__open").click();

  const detail = popup.getByRole("dialog", { name: "Clip Detail" });

  await expect(detail).toBeVisible();
  await expect(detail.locator("textarea")).not.toHaveValue("hunter2");

  await detail.getByRole("button", { name: "Toggle visibility" }).click();
  await popup.getByRole("dialog", { name: "Enter your PIN" }).getByPlaceholder("PIN").fill("4821");
  await popup.getByRole("button", { name: "Unlock" }).click();

  await expect(detail.locator("textarea")).toHaveValue("hunter2");
});

test("remembers the unlock between openings of the popup", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }) } });

  const first = await openPopup();

  await setPin(first, "4821");
  await first.close();

  const second = await openPopup();
  const row = clipRows(second).first();

  await row.hover();
  await row.getByRole("button", { name: "Toggle visibility" }).click();

  await expect(second.getByRole("dialog", { name: "Enter your PIN" })).toBeHidden();
  await expect(row).toContainText("hunter2");
});

test("removes a forgotten PIN along with the sensitive clips", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }), "c:bbbbbbbbbb": record("Public", 2) } });

  const popup = await openPopup();

  await setPin(popup, "4821");
  await popup.getByRole("button", { name: "Settings" }).click();

  const settings = popup.getByRole("dialog", { name: "Settings" });

  await settings.getByRole("button", { name: "Forgot your PIN?" }).click();
  await settings.getByRole("button", { name: /click again to remove the pin/i }).click();
  await expect(settings.getByText("PIN removed.")).toBeVisible();
  await popup.keyboard.press("Escape");

  await expect(clipRows(popup)).toHaveCount(1);
  await expect(clipRows(popup).first()).toContainText("Public");
});
