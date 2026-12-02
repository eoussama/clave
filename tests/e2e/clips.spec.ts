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
