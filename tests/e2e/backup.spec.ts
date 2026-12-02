import type { Page } from "@playwright/test";

import { readFile } from "node:fs/promises";

import { expect, record, test } from "./fixtures";



// The part of the extension API used inside `worker.evaluate`.
declare const chrome: { storage: { session: { remove: (key: string) => Promise<void> } } };

/**
 * Exports from the settings and reads the file saved.
 *
 * @param page The popup.
 * @param pin When the PIN is asked for: the PIN, or `false` to cancel; leave it out when it isn't asked.
 * @returns The file name and its parsed content.
 */
async function exportBackup(page: Page, pin?: string | false): Promise<{ name: string; backup: { app: string; clips: Array<{ content: string }> } }> {
  await page.getByRole("button", { name: "Settings" }).click();

  const download = page.waitForEvent("download");

  await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Export" }).click();

  if (pin !== undefined) {
    const prompt = page.getByRole("dialog", { name: "Enter your PIN" });

    await expect(prompt).toBeVisible();

    if (pin === false) {
      await prompt.getByRole("button", { name: "Cancel" }).click();
    }
    else {
      await prompt.getByPlaceholder("PIN").fill(pin);
      await prompt.getByRole("button", { name: "Unlock" }).click();
    }
  }

  const file = await download;

  return { name: file.suggestedFilename(), backup: JSON.parse(await readFile(await file.path(), "utf8")) };
}

test("exports every clip to a backup file", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("One", 1, { t: "First", g: ["work"] }), "c:bbbbbbbbbb": record("Two", 2) } });

  const popup = await openPopup();
  const { name, backup } = await exportBackup(popup);

  expect(name).toMatch(/^clave-\d{4}-\d{2}-\d{2}\.json$/);
  expect(backup.app).toBe("clave");
  expect(backup.clips.map(clip => clip.content)).toEqual(["Two", "One"]);
  await expect(popup.getByRole("status")).toHaveText("2 clips exported");
});

test("asks for the PIN before exporting sensitive clips, and leaves them out without it", async ({ seed, openPopup, worker }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { s: 1 }), "c:bbbbbbbbbb": record("Public", 2) } });

  const popup = await openPopup();

  await popup.getByRole("button", { name: "Settings" }).click();

  const settings = popup.getByRole("dialog", { name: "Settings" });

  await settings.getByPlaceholder("New PIN", { exact: true }).fill("4821");
  await settings.getByPlaceholder("New PIN again").fill("4821");
  await settings.getByRole("button", { name: "Set PIN" }).click();
  await expect(settings.getByText("PIN set. Sensitive clips are locked.")).toBeVisible();
  await worker.evaluate(async () => chrome.storage.session.remove("unlockedUntil"));
  await popup.reload();

  const withoutPin = await exportBackup(popup, false);

  expect(withoutPin.backup.clips.map(clip => clip.content)).toEqual(["Public"]);

  await popup.keyboard.press("Escape");

  const withPin = await exportBackup(popup, "4821");

  expect(withPin.backup.clips.map(clip => clip.content)).toEqual(["Public", "hunter2"]);
});
