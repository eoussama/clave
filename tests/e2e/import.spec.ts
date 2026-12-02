import type { BrowserContext, Page } from "@playwright/test";

import { Buffer } from "node:buffer";

import { clipRows, expect, record, shownContents, test } from "./fixtures";



/**
 * Opens the import page in a tab, as the settings do.
 *
 * @param context The browser.
 * @param extensionId The extension's ID.
 * @returns The page.
 */
async function openImport(context: BrowserContext, extensionId: string): Promise<Page> {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/import.html`);
  await expect(page.getByRole("heading", { name: "Import clips" })).toBeVisible();

  return page;
}

/**
 * Picks a backup file on the import page.
 *
 * @param page The import page.
 * @param backup The backup's content.
 * @returns Once read.
 */
async function pick(page: Page, backup: unknown): Promise<void> {
  await page.locator("input[type=file]").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
}

test("opens the import page in a tab from the settings", async ({ context, popup }) => {
  await popup.getByRole("button", { name: "Settings" }).click();

  const opened = context.waitForEvent("page");

  await popup.getByRole("button", { name: "Import clips, in a new tab" }).click();

  const page = await opened;

  await expect(page).toHaveURL(/import\.html$/);
});

test("imports a Clave backup, adding the clips that aren't here yet", async ({ context, extensionId, seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Already here", 1) } });

  const page = await openImport(context, extensionId);

  await pick(page, {
    app: "clave",
    version: 1,
    clips: [
      { id: "aaaaaaaaaa", title: "", content: "Already here", tags: [], sensitive: false, createdAt: 1, updatedAt: 1, keepOnDevice: false },
      { id: "bbbbbbbbbb", title: "Fresh", content: "From the backup", tags: ["work"], sensitive: false, createdAt: 2, updatedAt: 2, keepOnDevice: false },
    ],
  });

  await expect(page.getByText("2 clips in this Clave backup.")).toBeVisible();
  await page.getByRole("button", { name: "Import 2 clips" }).click();
  await expect(page.getByRole("status")).toContainText("1 clip imported. 1 was already here.");

  const popup = await openPopup();

  expect(await shownContents(popup)).toEqual(["From the backup", "Already here"]);
});

test("imports a Swift TODO backup, replacing the clips here once confirmed", async ({ context, extensionId, seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Old clip", 1) } });

  const page = await openImport(context, extensionId);

  await pick(page, { app: "swift-todo", version: 1, todos: [{ id: "todo1", text: "Buy milk #errands", createdAt: 5, updatedAt: 5 }] });
  await expect(page.getByText("1 to-do in this Swift TODO backup.")).toBeVisible();

  await page.getByRole("radio", { name: /^Replace/ }).check();
  await page.getByRole("button", { name: "Import 1 clip" }).click();
  await expect(page.getByRole("button", { name: /click again to delete/i })).toBeVisible();
  await page.getByRole("button", { name: /click again to delete/i }).click();
  await expect(page.getByRole("status")).toContainText("1 clip imported. 1 clip deleted.");

  const popup = await openPopup();

  await expect(clipRows(popup)).toHaveCount(1);
  await expect(clipRows(popup).first()).toContainText("Buy milk #errands");
  await expect(clipRows(popup).first()).toContainText("errands");
});

test("refuses a file that isn't a backup", async ({ context, extensionId }) => {
  const page = await openImport(context, extensionId);

  await pick(page, { hello: "world" });
  await expect(page.getByRole("alert")).toHaveText("This file is not a Clave or Swift TODO backup.");
});
