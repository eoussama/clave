import { clipRows, expect, record, test } from "./fixtures";



// The part of the extension API used inside `worker.evaluate` callbacks, which run in the service worker.
declare const chrome: {
  contextMenus: { update: (id: string, properties: object) => Promise<void> };
  storage: { session: { set: (items: object) => Promise<void> } };
  runtime: { getManifest: () => { omnibox?: { keyword: string } } };
};

test("offers clips to paste in fields once there are some", async ({ worker, seed, openPopup }) => {
  const pasteMenu = async (): Promise<boolean> => worker.evaluate(async () => {
    try {
      await chrome.contextMenus.update("clave:paste", {});

      return true;
    }
    catch {
      return false;
    }
  });

  await expect.poll(pasteMenu).toBe(false);

  await seed({ sync: { "c:aaaaaaaaaa": record("Paste me", 1) } });
  await openPopup();

  await expect.poll(pasteMenu).toBe(true);
  await expect.poll(async () => worker.evaluate(async () => chrome.contextMenus.update("clave:paste:aaaaaaaaaa", {}).then(() => true, () => false))).toBe(true);
});

test("answers to the clave keyword in the address bar", async ({ worker }) => {
  expect(await worker.evaluate(() => chrome.runtime.getManifest().omnibox)).toEqual({ keyword: "clave" });
});

test("opens on what was picked in the address bar, so Enter copies it", async ({ context, worker, seed, openPopup }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seed({ sync: { "c:aaaaaaaaaa": record("Office wifi: hunter2", 1, { t: "Wi-Fi" }), "c:bbbbbbbbbb": record("Lunch", 2) } });

  // A search typed there.
  await worker.evaluate(async now => chrome.storage.session.set({ omnibox: { query: "wifi", clipId: null, at: now } }), Date.now());

  let popup = await openPopup();

  await expect(popup.getByPlaceholder("Search...")).toHaveValue("wifi");
  await expect(clipRows(popup)).toHaveCount(1);
  await expect(clipRows(popup).first().locator(".clip__main")).toBeFocused();
  await popup.keyboard.press("Enter");
  await expect.poll(async () => popup.evaluate(async () => navigator.clipboard.readText())).toBe("Office wifi: hunter2");
  await popup.close();

  // A clip picked there.
  await worker.evaluate(async now => chrome.storage.session.set({ omnibox: { query: "", clipId: "bbbbbbbbbb", at: now } }), Date.now());
  popup = await openPopup();

  await expect(popup.getByPlaceholder("Search...")).toHaveValue("");
  await expect(clipRows(popup).filter({ hasText: "Lunch" }).locator(".clip__main")).toBeFocused();
});
