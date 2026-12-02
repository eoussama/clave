import { clipRows, expect, record, shownContents, test } from "./fixtures";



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

test("deletes a clip once the delete is confirmed", async ({ seed, openPopup, storage }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("Keep", 1), "c:bbbbbbbbbb": record("Delete me", 2) } });

  const popup = await openPopup();

  await clipRows(popup).nth(1).locator(".clip__box").click();
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeVisible();

  const remove = popup.locator(".modal__control--delete button");

  await remove.click();
  await expect(popup.getByText("Click again to delete")).toBeVisible();
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeVisible();

  await remove.click();
  await expect(popup.getByRole("heading", { name: "Clip Detail" })).toBeHidden();
  await expect(clipRows(popup)).toHaveCount(1);
  expect(await shownContents(popup)).toEqual(["Keep"]);
  await expect.poll(async () => Object.keys(await storage("sync")).filter(key => key.startsWith("c:"))).toEqual(["c:aaaaaaaaaa"]);
});
