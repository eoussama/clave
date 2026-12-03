import { clipRows, expect, record, shownContents, test } from "./fixtures";



// The part of the extension API used inside `worker.evaluate`.
declare const chrome: { runtime: { getManifest: () => { commands?: Record<string, { suggested_key?: { default?: string } }> } } };

test("moves through the rows with the arrows, and back up to the search", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Older", 1), "c:bbbbbbbbbb": record("Newer", 2) } });

  const popup = await openPopup();
  const search = popup.getByPlaceholder("Search...");
  const rows = popup.locator(".clip__main");

  await popup.keyboard.press("/");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");

  await popup.keyboard.press("ArrowDown");
  await expect(rows.nth(0)).toBeFocused();
  await popup.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await popup.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await popup.keyboard.press("ArrowUp");
  await expect(rows.nth(0)).toBeFocused();
  await popup.keyboard.press("ArrowUp");
  await expect(search).toBeFocused();
});

test("copies the focused clip with C or Enter, opens it with O, and edits it with E", async ({ context, seed, openPopup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: { "c:aaaaaaaaaa": record("Keyboard text", 1) } });

  const popup = await openPopup();
  const clipboard = async (): Promise<string> => popup.evaluate(async () => navigator.clipboard.readText());

  await popup.keyboard.press("ArrowDown");
  await popup.keyboard.press("c");
  await expect.poll(clipboard).toBe("Keyboard text");
  await expect(popup.getByRole("status")).toHaveText("Copied to the clipboard");

  await popup.evaluate(async () => navigator.clipboard.writeText(""));
  await popup.keyboard.press("Enter");
  await expect.poll(clipboard).toBe("Keyboard text");
  await expect(popup.getByRole("dialog")).toHaveCount(0);

  await popup.keyboard.press("o");
  await expect(popup.getByRole("dialog", { name: "Clip Detail" })).toBeVisible();
  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("dialog")).toHaveCount(0);

  await popup.keyboard.press("e");
  await expect(popup.getByRole("dialog", { name: "Update Clip" })).toBeVisible();
});

test("starts a clip with N and saves it with Ctrl+Enter", async ({ popup }) => {
  await popup.keyboard.press("n");
  await expect(popup.getByRole("dialog", { name: "Create Clip" })).toBeVisible();

  await popup.keyboard.press("Tab");
  await popup.keyboard.type("Typed and saved");
  await popup.keyboard.press("Control+Enter");

  await expect(popup.getByRole("dialog")).toBeHidden();
  expect(await shownContents(popup)).toEqual(["Typed and saved"]);
});

test("leaves letters to the search box while typing", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("needle", 1) } });

  const popup = await openPopup();

  await popup.getByPlaceholder("Search...").fill("nec");
  await popup.keyboard.press("e");

  await expect(popup.getByRole("dialog")).toBeHidden();
  await expect(popup.getByPlaceholder("Search...")).toHaveValue("nece");
  await expect(clipRows(popup)).toHaveCount(0);
});

test("lists the shortcuts with ?, and from the header", async ({ popup }) => {
  await popup.keyboard.press("?");

  const help = popup.getByRole("dialog", { name: "Keyboard shortcuts" });

  await expect(help).toBeVisible();
  await expect(help).toContainText("Copy the focused clip");
  await expect(help).toContainText("Open Clave from any page");
  await expect(help).toContainText("Move the focused clip up or down");
  await expect(help).toContainText("Open the focused clip's menu");

  await popup.keyboard.press("Escape");
  await expect(help).toBeHidden();

  await popup.getByRole("button", { name: "Keyboard shortcuts" }).click();
  await expect(help).toBeVisible();
});

test("suggests a browser shortcut that opens the popup", async ({ worker }) => {
  const manifest = await worker.evaluate(() => chrome.runtime.getManifest());

  expect(manifest.commands?._execute_action?.suggested_key?.default).toBe("Alt+Shift+C");
});
