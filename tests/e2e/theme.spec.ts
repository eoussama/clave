import { clipRows, expect, record, test, violations } from "./fixtures";



test.use({ colorScheme: "dark" });

test("follows a dark system, readable everywhere", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1, g: ["password"] }), "c:bbbbbbbbbb": record("Hello", 2, { t: "Greet", g: ["work"] }) } });

  const popup = await openPopup();

  expect(await popup.evaluate(() => getComputedStyle(document.body).colorScheme)).toBe("dark");
  await clipRows(popup).first().hover();
  expect(await violations(popup)).toEqual([]);

  await clipRows(popup).first().locator(".clip__open").click();
  await expect(popup.getByRole("dialog", { name: "Clip Detail" })).toBeVisible();
  expect(await violations(popup)).toEqual([]);
  await popup.keyboard.press("Escape");

  await popup.getByRole("button", { name: "Settings" }).click();
  await expect(popup.getByRole("dialog", { name: "Settings" })).toBeVisible();
  expect(await violations(popup)).toEqual([]);
});

test("keeps a picked scheme over the system's, on the next opening too", async ({ openPopup }) => {
  const popup = await openPopup();

  await popup.getByRole("button", { name: "Settings" }).click();
  await popup.getByRole("combobox", { name: "Appearance" }).selectOption("light");

  await expect(popup.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await popup.evaluate(() => getComputedStyle(document.body).colorScheme)).toBe("light");
  await popup.close();

  const again = await openPopup();

  await expect(again.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await violations(again)).toEqual([]);
});
