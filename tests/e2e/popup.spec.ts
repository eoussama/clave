import { clipRows, expect, record, shownContents, test } from "./fixtures";



// The part of the extension API used inside `worker.evaluate` callbacks, which run in the service worker.
declare const chrome: { contextMenus: { update: (id: string, properties: object) => Promise<void> } };

test("opens on an empty list with a way to save the first clip", async ({ popup }) => {
  await expect(popup.getByText("No clips saved!")).toBeVisible();
  await expect(popup.getByRole("contentinfo")).toContainText(/Clave • v\d+\.\d+\.\d+/);
});

test("fits the popup frame without widening it, even while the shine sweeps", async ({ popup }) => {
  for (let i = 0; i < 6; i++) {
    expect(await popup.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([380, 520]);
    await popup.waitForTimeout(170);
  }
});

test("saves a new clip and syncs it", async ({ popup, storage }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await expect(popup.getByRole("heading", { name: "Create Clip" })).toBeVisible();

  await popup.getByPlaceholder("Optional title...").fill("Greeting");
  await popup.getByPlaceholder("Enter the content to save...").fill("Hello, world!");
  await popup.getByRole("button", { name: "Create" }).click();

  await expect(clipRows(popup)).toHaveCount(1);
  expect(await shownContents(popup)).toEqual(["Hello, world!"]);

  await expect.poll(async () => Object.keys(await storage("sync")).filter(key => key.startsWith("c:"))).toHaveLength(1);
});

test("refuses to save a clip without content", async ({ popup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByRole("button", { name: "Create" }).click();

  await expect(popup.getByText("Content is required")).toBeVisible();
  await expect(popup.getByRole("heading", { name: "Create Clip" })).toBeVisible();
});

test("shows clips saved on another device, and opens one", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("From another device", 1, { t: "Remote" }) } });

  const popup = await openPopup();

  expect(await shownContents(popup)).toEqual(["From another device"]);

  await clipRows(popup).first().getByRole("button").first().click();
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeVisible();
  await expect(popup.getByPlaceholder("Enter the content to save...")).toHaveValue("From another device");
});

test("closes a dialog on a click around it, but not on one made while it is still coming in", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("First", 1) } });

  const popup = await openPopup();
  const settings = popup.getByRole("dialog", { name: "Settings" });

  // Coming in, unseen yet: a click where it will be leaves it be.
  await popup.getByRole("button", { name: "Settings" }).click();
  await popup.mouse.click(190, 260);
  await expect(settings).toBeVisible();
  await expect(settings).not.toHaveClass(/entering/);

  // There: a click on the overlay above it closes it, and focus goes back to the button.
  await popup.mouse.click(190, 8);
  await expect(settings).toBeHidden();
  await expect(popup.getByRole("button", { name: "Settings" })).toBeFocused();

  // The clip's detail too, and focus goes back to its row.
  await clipRows(popup).first().locator(".clip__open").click();
  await expect(popup.getByRole("dialog", { name: "Clip Detail" })).not.toHaveClass(/entering/);
  await popup.mouse.click(190, 8);
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(clipRows(popup).first().locator(".clip__open")).toBeFocused();
});

test("keeps clips once the popup closes", async ({ popup, openPopup }) => {
  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByPlaceholder("Enter the content to save...").fill("Kept");
  await popup.getByRole("button", { name: "Create" }).click();
  await expect(clipRows(popup)).toHaveCount(1);
  await popup.close();

  const again = await openPopup();

  expect(await shownContents(again)).toEqual(["Kept"]);
});

test("syncs on demand from the header, and says when everything is synced", async ({ popup, storage }) => {
  const sync = popup.getByRole("button", { name: /^Sync:/ });

  await expect(sync).toHaveAccessibleName("Sync: Synced.");

  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await popup.getByPlaceholder("Enter the content to save...").fill("Synced on demand");
  await popup.getByRole("button", { name: "Create" }).click();

  await sync.click();
  await expect(sync).toHaveAccessibleName("Sync: Synced.");
  expect(Object.keys(await storage("sync")).filter(key => key.startsWith("c:"))).toHaveLength(1);
});

test("keeps the sync button's icon its size while it turns into a spinner", async ({ popup }) => {
  const sync = popup.getByRole("button", { name: /^Sync:/ });
  const cdp = await popup.context().newCDPSession(popup);

  await expect(sync).toBeVisible();
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.05 });
  await sync.click();

  // Both icons at once, mid-crossfade, each at full width.
  const widths = await sync.locator(".btn__icon-wrapper").evaluateAll(icons => icons.map(icon => icon.getBoundingClientRect().width));

  expect(widths.length).toBeGreaterThan(0);
  expect(widths.every(width => width === 14)).toBe(true);
});

test("adds a context menu item to save selected text, or a field, as a clip", async ({ worker }) => {
  // Updating an item only works when it exists; this one is added once the extension is installed.
  await expect.poll(async () => worker.evaluate(async () => {
    try {
      await chrome.contextMenus.update("clave:save-clip", {});

      return true;
    }
    catch {
      return false;
    }
  })).toBe(true);
});

test("fills a phone's screen, with nothing scrolling sideways", async ({ context, extensionId, seed }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("A clip with a long enough line of text to need wrapping on a phone", 1, { g: ["work", "email", "shopping", "later"] }) } });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  // As Firefox for Android says it is.
  await cdp.send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Android 14; Mobile; rv:142.0) Gecko/142.0 Firefox/142.0" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(clipRows(page)).toHaveCount(1);

  const size = async (): Promise<Array<number>> => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.documentElement.clientHeight]);

  expect(await size()).toEqual([360, 360, 740]);

  await clipRows(page).first().locator(".clip__open").click();
  await expect(page.getByRole("dialog", { name: "Clip Detail" })).toBeVisible();
  expect(await size()).toEqual([360, 360, 740]);
});
