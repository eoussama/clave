import { clipRows, expect, openClip, record, setPin, shownContents, test } from "./fixtures";



test("copies a clip's content to the clipboard", async ({ context, seed, openPopup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: { "c:aaaaaaaaaa": record("Copy me", 1) } });

  const popup = await openPopup();
  const row = clipRows(popup).first();

  await row.hover();
  await row.locator(".clip__control--copy button").click();

  await expect.poll(async () => popup.evaluate(async () => navigator.clipboard.readText())).toBe("Copy me");
  expect(await shownContents(popup)).toEqual(["Copy me"]);
});



test("copies a clip with a click on its row, without opening it", async ({ context, seed, openPopup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: { "c:aaaaaaaaaa": record("Clicked", 1, { t: "A title" }) } });

  const popup = await openPopup();

  await clipRows(popup).first().locator(".clip__main").click();

  await expect.poll(async () => popup.evaluate(async () => navigator.clipboard.readText())).toBe("Clicked");
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(clipRows(popup).first().getByRole("button", { name: "Copied" })).toBeAttached();
});
test("copies a clip from its detail, asking for the PIN first when it's sensitive", async ({ context, seed, openPopup, relock }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: { "c:aaaaaaaaaa": record("Plain text", 1), "c:bbbbbbbbbb": record("hunter2", 2, { s: 1 }) } });

  const popup = await openPopup();
  const clipboard = async (): Promise<string> => popup.evaluate(async () => navigator.clipboard.readText());

  await openClip(clipRows(popup).filter({ hasText: "Plain text" }));

  const detail = popup.getByRole("dialog", { name: "Clip Detail" });

  await detail.getByRole("button", { name: "Copy" }).click();
  await expect.poll(clipboard).toBe("Plain text");
  await expect(detail.getByRole("button", { name: "Copied" })).toBeVisible();
  await popup.keyboard.press("Escape");

  await setPin(popup, "4821");
  await relock();
  await popup.reload();
  await openClip(clipRows(popup).nth(0));
  await detail.getByRole("button", { name: "Copy" }).click();

  const prompt = popup.getByRole("dialog", { name: "Enter your PIN" });

  await prompt.getByPlaceholder("PIN").fill("4821");
  await prompt.getByRole("button", { name: "Unlock" }).click();
  await expect.poll(clipboard).toBe("hunter2");
});
test("searches clips by title, tag and content, and says when nothing matches", async ({ seed, openPopup }) => {
  await seed({
    sync: {
      "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }),
      "c:bbbbbbbbbb": record("me@example.com", 2, { t: "Email", g: ["work"] }),
      "c:cccccccccc": record("Groceries: milk, eggs", 3),
    },
  });

  const popup = await openPopup();
  const search = popup.getByPlaceholder("Search...");

  await search.fill("#work");
  await expect(clipRows(popup)).toHaveCount(1);
  expect(await shownContents(popup)).toEqual(["me@example.com"]);

  await search.fill("milk");
  await expect(clipRows(popup)).toHaveCount(1);
  expect(await shownContents(popup)).toEqual(["Groceries: milk, eggs"]);

  // A sensitive clip's hidden content isn't searched.
  await search.fill("hunter2");
  await expect(popup.getByText("No clips match your search.")).toBeVisible();
  await expect(search).toBeVisible();

  await search.fill("");
  await expect(clipRows(popup)).toHaveCount(3);
});

test("deletes a clip at once, and puts it back as it was on Undo", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Keep", 1), "c:bbbbbbbbbb": record("Delete me", 2, { t: "Titled" }) } });

  const popup = await openPopup();
  const synced = async (): Promise<Array<string>> => Object.keys(await storage("sync")).filter(key => key.startsWith("c:")).sort();

  await openClip(clipRows(popup).filter({ hasText: "Delete me" }));
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeVisible();
  await popup.locator(".modal__control--delete button").click();

  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeHidden();
  await expect(clipRows(popup)).toHaveCount(1);
  expect(await shownContents(popup)).toEqual(["Keep"]);
  await expect.poll(synced).toEqual(["c:aaaaaaaaaa"]);

  const toast = popup.locator(".toast");

  await expect(toast).toContainText("Clip deleted");
  await toast.getByRole("button", { name: "Undo" }).click();

  await expect(clipRows(popup)).toHaveCount(2);
  expect(await shownContents(popup)).toEqual(["Delete me", "Keep"]);
  await expect(clipRows(popup).first()).toContainText("Titled");
  await expect.poll(synced).toEqual(["c:aaaaaaaaaa", "c:bbbbbbbbbb"]);
});

test("updates a clip once something in it changed", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Old text", 1, { t: "Note" }) } });

  const popup = await openPopup();

  await openClip(clipRows(popup).first());
  await popup.locator(".modal__control--edit button").click();
  await expect(popup.getByRole("heading", { name: "Update Clip" })).toBeVisible();

  const update = popup.getByRole("button", { name: "Update" });

  await expect(update).toBeDisabled();

  await popup.getByPlaceholder("Enter the content to save...").fill("New text");
  await expect(update).toBeEnabled();
  await update.click();

  await expect(popup.getByRole("heading", { name: "Update Clip" })).toBeHidden();
  expect(await shownContents(popup)).toEqual(["New text"]);
  await expect.poll(async () => (await storage("sync"))["c:aaaaaaaaaa"]).toMatchObject({ b: "New text", t: "Note" });
});

test("shows the newest clips first, and puts a new one on top", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Oldest", 1), "c:bbbbbbbbbb": record("Middle", 2), "c:cccccccccc": record("Newest", 3) } });

  const popup = await openPopup();

  expect(await shownContents(popup)).toEqual(["Newest", "Middle", "Oldest"]);

  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByPlaceholder("Enter the content to save...").fill("Brand new");
  await popup.getByRole("button", { name: "Create" }).click();

  await expect(clipRows(popup)).toHaveCount(4);
  expect(await shownContents(popup)).toEqual(["Brand new", "Newest", "Middle", "Oldest"]);
});

test("brings a clip just saved into view and flashes it", async ({ seed, openPopup }) => {
  const many: Record<string, unknown> = {};

  for (let i = 0; i < 15; i++) {
    many[`c:${String(i).padStart(10, "0")}`] = record(`Clip ${i}`, i + 1);
  }

  await seed({ sync: many });

  const popup = await openPopup();

  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByPlaceholder("Enter the content to save...").fill("Just saved");
  await popup.getByRole("button", { name: "Create" }).click();

  const row = popup.locator(".clip--highlighted");

  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Just saved");
  await expect(row).toBeInViewport();
  // The flash wears off.
  await expect(popup.locator(".clip--highlighted")).toHaveCount(0, { timeout: 5_000 });
});

test("keeps the list's search and scroll while a clip is open", async ({ seed, openPopup }) => {
  const many: Record<string, unknown> = {};

  for (let i = 0; i < 15; i++) {
    many[`c:${String(i).padStart(10, "0")}`] = record(`Clip ${i}`, i + 1);
  }

  await seed({ sync: many });

  const popup = await openPopup();
  const list = popup.locator(".clips-items");

  await list.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });

  const scrolled = await list.evaluate(node => node.scrollTop);

  expect(scrolled).toBeGreaterThan(0);

  await openClip(clipRows(popup).filter({ hasText: "Clip 0" }));
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeVisible();
  await popup.getByRole("button", { name: "Close" }).click();
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeHidden();
  await expect(clipRows(popup).filter({ hasText: "Clip 0" })).toBeVisible();

  expect(Math.abs(await list.evaluate(node => node.scrollTop) - scrolled)).toBeLessThan(60);

  await popup.getByPlaceholder("Search...").fill("Clip 1");
  await openClip(clipRows(popup).first());
  await popup.getByRole("button", { name: "Close" }).click();
  await expect(popup.getByPlaceholder("Search...")).toHaveValue("Clip 1");
});

test("keeps a clip on this device, marks it, and syncs it again", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Movable", 1, { t: "Move me" }) } });

  const popup = await openPopup();

  await openClip(clipRows(popup).first());

  const detail = popup.getByRole("dialog", { name: "Clip Detail" });

  await expect(detail.getByText("Synced across your devices.")).toBeVisible();
  await detail.getByRole("button", { name: "Keep on this device" }).click();
  await expect(detail.getByText("Kept on this device only.")).toBeVisible();
  await expect.poll(async () => Object.keys(await storage("sync")).includes("c:aaaaaaaaaa")).toBe(false);

  await popup.keyboard.press("Escape");
  await expect(clipRows(popup).first().getByText("On this device only")).toBeAttached();

  await openClip(clipRows(popup).first());
  await detail.getByRole("button", { name: "Sync it" }).click();
  await expect(detail.getByText("Synced across your devices.")).toBeVisible();
  await expect.poll(async () => Object.keys(await storage("sync")).includes("c:aaaaaaaaaa")).toBe(true);
});

test("shows how much of the sync space is used", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("x".repeat(5_000), 1) } });

  const popup = await openPopup();

  await popup.getByRole("button", { name: "Settings" }).click();

  const settings = popup.getByRole("dialog", { name: "Settings" });

  await expect(settings.getByRole("progressbar")).toHaveAttribute("value", "5");
  await expect(settings.getByText("5% used")).toBeVisible();
  await expect(settings.getByText("1 synced")).toBeVisible();
  await expect(settings.getByText("0 on this device only")).toBeVisible();
});

test("tags a new clip with what it holds, and makes a password sensitive", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  const detail = popup.getByRole("dialog", { name: "Create Clip" });
  const content = detail.getByPlaceholder("Enter the content to save...");

  await content.fill("someone@example.com");
  await expect(detail.getByRole("button", { name: "Remove the email tag" })).toBeVisible();
  await expect(detail.getByRole("status")).toHaveText("Tagged as email");

  await content.fill("https://example.com");
  await expect(detail.getByRole("button", { name: "Remove the email tag" })).toBeHidden();
  await expect(detail.getByRole("button", { name: "Remove the link tag" })).toBeVisible();

  await content.fill("Tr0ub4dor&3");
  await expect(detail.getByRole("button", { name: "Remove the password tag" })).toBeVisible();
  await expect(detail.getByRole("switch", { name: "Sensitive" })).toHaveAttribute("aria-checked", "true");
  await expect(detail.getByRole("status")).toHaveText("Tagged as password, and marked sensitive");

  await detail.getByRole("button", { name: "Create" }).click();
  await expect(clipRows(popup).first()).toContainText("password");
  await expect(clipRows(popup).first()).not.toContainText("Tr0ub4dor&3");
});

test("only keeps a new clip sensitive while it holds a password", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  const detail = popup.getByRole("dialog", { name: "Create Clip" });
  const content = detail.getByPlaceholder("Enter the content to save...");
  const sensitive = detail.getByRole("switch", { name: "Sensitive" });

  // Typed key by key, it looks like a password halfway through, then stops.
  await content.pressSequentially("Tr0ub4dor&3");
  await expect(sensitive).toHaveAttribute("aria-checked", "true");
  await content.pressSequentially(" is my old one");
  await expect(sensitive).toHaveAttribute("aria-checked", "false");
  await expect(detail.getByRole("button", { name: "Remove the password tag" })).toBeHidden();

  await content.fill("");
  await content.pressSequentially("Groceries: milk");
  await expect(sensitive).toHaveAttribute("aria-checked", "false");
  await expect(detail.getByRole("button", { name: "Remove the password tag" })).toBeHidden();
});

test("leaves the sensitive switch alone once it was set by hand", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  const detail = popup.getByRole("dialog", { name: "Create Clip" });
  const sensitive = detail.getByRole("switch", { name: "Sensitive" });

  await sensitive.click();
  await sensitive.click();
  await expect(sensitive).toHaveAttribute("aria-checked", "false");

  await detail.getByPlaceholder("Enter the content to save...").fill("Tr0ub4dor&3");
  await expect(detail.getByRole("button", { name: "Remove the password tag" })).toBeVisible();
  await expect(sensitive).toHaveAttribute("aria-checked", "false");
});

test("saves what's pasted in the popup as a new clip, tagged with what it holds", async ({ context, popup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await popup.evaluate(async () => navigator.clipboard.writeText("someone@example.com"));
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await popup.keyboard.press("ControlOrMeta+V");

  const detail = popup.getByRole("dialog", { name: "Create Clip" });

  await expect(detail.getByPlaceholder("Enter the content to save...")).toHaveValue("someone@example.com");
  await expect(detail.getByRole("button", { name: "Remove the email tag" })).toBeVisible();
  await detail.getByRole("button", { name: "Create" }).click();
  await expect(clipRows(popup).first()).toContainText("someone@example.com");
});

test("saves what's pasted with Ctrl+Shift+V right away, as the dialog would, and takes it back on Undo", async ({ context, popup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await popup.evaluate(async () => navigator.clipboard.writeText("someone@example.com"));
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await popup.keyboard.press("ControlOrMeta+Shift+V");

  await expect(clipRows(popup)).toHaveCount(1);
  await expect(clipRows(popup).first()).toContainText("someone@example.com");
  await expect(clipRows(popup).first()).toContainText("email");
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(popup.locator(".toast")).toContainText("Clip saved");

  await popup.locator(".toast").getByRole("button", { name: "Undo" }).click();
  await expect(clipRows(popup)).toHaveCount(0);

  // A password is saved sensitive, as the dialog would have it, and says so.
  await popup.evaluate(async () => navigator.clipboard.writeText("Tr0ub4dor&3"));
  await popup.keyboard.press("ControlOrMeta+Shift+V");
  await expect(popup.locator(".toast")).toContainText("Saved as a sensitive clip");
  await expect(clipRows(popup).first()).not.toContainText("Tr0ub4dor&3");

  // A plain Ctrl+V after it still opens the dialog.
  await popup.evaluate(async () => navigator.clipboard.writeText("Hello"));
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await popup.keyboard.press("ControlOrMeta+V");
  await expect(popup.getByRole("dialog", { name: "Create Clip" })).toBeVisible();
});

test("leaves a paste into the search alone", async ({ context, seed, openPopup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: { "c:aaaaaaaaaa": record("Groceries: milk, eggs", 1) } });

  const popup = await openPopup();

  await popup.evaluate(async () => navigator.clipboard.writeText("milk"));

  const search = popup.getByPlaceholder("Search...");

  await search.focus();
  await popup.keyboard.press("ControlOrMeta+V");
  await expect(search).toHaveValue("milk");
  await expect(popup.getByRole("dialog")).toHaveCount(0);
});

test("keeps a search typed right after saving a clip", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  const detail = popup.getByRole("dialog", { name: "Create Clip" });

  await detail.getByPlaceholder("Enter the content to save...").fill("Fresh clip");
  await detail.getByRole("button", { name: "Create" }).click();
  await expect(detail).toBeHidden();

  // Still within the two seconds the new clip is highlighted.
  const search = popup.getByPlaceholder("Search...");

  await search.pressSequentially("xyz");
  await expect(search).toHaveValue("xyz");
});

test("saves a tag typed but not added yet", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  const detail = popup.getByRole("dialog", { name: "Create Clip" });

  await detail.getByPlaceholder("Enter the content to save...").fill("Tagged on save");
  await detail.locator("input[name=tags-input]").fill("later");
  await detail.getByRole("button", { name: "Create" }).click();
  await expect(clipRows(popup).first()).toContainText("later");
});

test("detects a pasted password again after a reset", async ({ context, popup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await popup.evaluate(async () => navigator.clipboard.writeText("Tr0ub4dor&3"));
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await popup.keyboard.press("ControlOrMeta+V");

  const detail = popup.getByRole("dialog", { name: "Create Clip" });

  await detail.getByPlaceholder("Optional title...").fill("Router");
  await detail.locator(".modal__control--reset button").click();
  await expect(detail.getByRole("button", { name: "Remove the password tag" })).toBeVisible();
  await expect(detail.getByRole("switch", { name: "Sensitive" })).toHaveAttribute("aria-checked", "true");
});

test("keeps a change made on another device to the fields an edit didn't touch", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Body", 1, { t: "Old title" }) } });

  const popup = await openPopup();

  await openClip(clipRows(popup).first());
  await popup.getByRole("dialog", { name: "Clip Detail" }).getByRole("button", { name: "Edit" }).click();

  const detail = popup.getByRole("dialog", { name: "Update Clip" });

  // Another device tags it while it's open here.
  await seed({ sync: { "c:aaaaaaaaaa": record("Body", 1, { t: "Old title", g: ["remote"], u: 5_000 }) } });
  await detail.getByPlaceholder("Optional title...").fill("New title");
  await detail.getByRole("button", { name: "Update" }).click();

  await expect(clipRows(popup).first()).toContainText("New title");
  await expect(clipRows(popup).first()).toContainText("remote");
});
