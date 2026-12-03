import type { Page } from "@playwright/test";

import { clipRows, expect, openClip, test } from "./fixtures";



// The part of the extension API used inside `evaluate` callbacks, which run in the popup.
declare const chrome: { storage: Record<"sync" | "local", { get: (keys: null) => Promise<Record<string, unknown>> }> };

/**
 * Puts a picture on the system clipboard, as a screenshot does.
 *
 * @param page The popup.
 * @returns Once it's there.
 */
async function copyScreenshot(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(40, 30);
    const context = canvas.getContext("2d")!;

    context.fillStyle = "#61a3ba";
    context.fillRect(0, 0, 40, 30);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": await canvas.convertToBlob({ type: "image/png" }) })]);
  });
}

/**
 * Pastes files into the popup, as a paste of files copied in a file manager carries them.
 *
 * @param page The popup.
 * @param files Each file's name, type and size.
 * @returns Once pasted.
 */
async function pasteFiles(page: Page, files: ReadonlyArray<{ name: string; type: string; size: number }>): Promise<void> {
  await page.evaluate((list) => {
    const data = new DataTransfer();

    for (const file of list) {
      data.items.add(new File([new Uint8Array(file.size).fill(65)], file.name, { type: file.type }));
    }

    (document.activeElement as HTMLElement | null)?.blur();
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, files);
}

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("saves a screenshot pasted in the popup, on this device only, and copies it back as a picture", async ({ popup }) => {
  await copyScreenshot(popup);
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await popup.keyboard.press("ControlOrMeta+V");

  const row = clipRows(popup).first();

  await expect(clipRows(popup)).toHaveCount(1);
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(popup.locator(".toast")).toContainText("Clip saved");
  await expect(row).toContainText("image.png");
  await expect(row).toContainText("image");
  // Its tile is the picture itself.
  await expect(row.locator(".clip__badge--picture img")).toHaveAttribute("src", /^data:image\//);

  // Kept on this device: nothing of it in sync.
  const areas = await popup.evaluate(async () => [Object.keys(await chrome.storage.sync.get(null)), await chrome.storage.local.get(null)]);
  const [synced, local] = areas as [Array<string>, Record<string, unknown>];

  expect(synced.filter(key => key.startsWith("c:"))).toEqual([]);
  expect(Object.values(local).find(value => typeof value === "object" && value !== null && "f" in value)).toMatchObject({ b: "image.png", k: 1, f: { n: "image.png", m: "image/png", w: 40, h: 30 } });

  // Copied back, it's a picture again, not text.
  await popup.evaluate(async () => navigator.clipboard.writeText("something else"));
  await row.hover();
  await row.getByRole("button", { name: "Copy" }).click();
  await expect(row.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect.poll(async () => popup.evaluate(async () => (await navigator.clipboard.read()).flatMap(item => [...item.types]))).toContain("image/png");

  // Its detail shows it whole, says it stays here, and offers no sync and no sensitivity.
  await openClip(row);

  const detail = popup.getByRole("dialog", { name: "Clip Detail" });

  await expect(detail.getByRole("img", { name: "image.png" })).toHaveAttribute("src", /^blob:/);
  await expect(detail).toContainText("Kept on this device only: files and screenshots don't sync.");
  await expect(detail).toContainText("PNG · ");
  await expect(detail).toContainText("40 × 30");
  await expect(detail.getByRole("button", { name: "Sync it" })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: "Copy" })).toBeVisible();
});

test("saves files pasted, downloads one that isn't a picture, and takes them back on Undo", async ({ popup }) => {
  await pasteFiles(popup, [{ name: "notes.txt", type: "text/plain", size: 1200 }, { name: "report.pdf", type: "application/pdf", size: 2048 }]);
  await expect(clipRows(popup)).toHaveCount(2);
  await expect(popup.locator(".toast")).toContainText("2 clips saved");

  const row = clipRows(popup).filter({ hasText: "notes.txt" });

  await expect(row).toContainText("1 kB");
  await expect(row.locator(".clip__badge--file")).toBeVisible();

  // A file that isn't a picture can't go on the clipboard: it's saved where downloads go.
  await row.hover();

  const [download] = await Promise.all([popup.waitForEvent("download"), row.getByRole("button", { name: "Download" }).click()]);

  expect(download.suggestedFilename()).toBe("notes.txt");

  // Its menu has no other forms, no QR code and no sync.
  await row.click({ button: "right", position: { x: 120, y: 20 } });

  const menu = popup.getByRole("menu");

  await expect(menu.getByRole("menuitem", { name: "Download" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Copy as" })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Show QR code" })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: /Sync it|Keep on this device/ })).toHaveCount(0);
  await popup.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  // Undo takes back the paste it says, once its toast has replaced the last one.
  await pasteFiles(popup, [{ name: "a.png", type: "image/png", size: 10 }]);
  await expect(clipRows(popup)).toHaveCount(3);
  // The last toast may still be fading out.
  await popup.locator(".toast").filter({ hasText: "Clip saved" }).getByRole("button", { name: "Undo" }).click();
  await expect(clipRows(popup)).toHaveCount(2);
  await expect(clipRows(popup).filter({ hasText: "a.png" })).toHaveCount(0);
});

test("leaves out a file too large to keep, and saves text over the picture copied with it", async ({ popup }) => {
  await pasteFiles(popup, [{ name: "huge.bin", type: "application/octet-stream", size: 26 * 1024 * 1024 }]);
  await expect(popup.locator(".toast")).toContainText("Too large to keep: huge.bin. Files can be 25 MB at most.");
  await expect(clipRows(popup)).toHaveCount(0);

  // Copied from a spreadsheet: its text, and a picture of it. The text is what's kept.
  await popup.evaluate(async () => {
    const canvas = new OffscreenCanvas(10, 10);

    canvas.getContext("2d")!.fillRect(0, 0, 10, 10);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": await canvas.convertToBlob({ type: "image/png" }), "text/plain": new Blob(["A1\tB1"], { type: "text/plain" }) })]);
  });
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await popup.keyboard.press("ControlOrMeta+V");
  await expect(popup.getByRole("dialog", { name: "Create Clip" }).getByPlaceholder("Enter the content to save...")).toHaveValue("A1\tB1");
});
