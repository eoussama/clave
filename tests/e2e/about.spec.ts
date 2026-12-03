import { expect, test, violations } from "./fixtures";



test("ends the settings with about Clave: its version, a tip link and where to learn more", async ({ context, popup }) => {
  await popup.getByRole("button", { name: "Settings" }).click();

  const about = popup.getByRole("region", { name: "About" });

  await about.scrollIntoViewIfNeeded();
  await expect(about).toContainText(/Clave\s+Version \d+\.\d+\.\d+/);
  await expect(about).toContainText("Made by Oussama Essamadi");

  const tip = about.getByRole("link", { name: "Leave a tip (opens in a new tab)" });

  await expect(tip).toHaveAttribute("href", "https://to.ouss.es/tip");
  await expect(about.getByRole("link", { name: /^Release notes/ })).toHaveAttribute("href", /^https:\/\/github\.com\/eoussama\/clave\/releases\/tag\/v\d+\.\d+\.\d+$/);

  // Every link opens in a tab of its own, and says so.
  for (const link of await about.getByRole("link").all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link).toHaveAccessibleName(/\(opens in a new tab\)$/);
  }

  expect(await violations(popup)).toEqual([]);

  await popup.emulateMedia({ colorScheme: "dark" });
  expect(await violations(popup)).toEqual([]);

  // The tip link, drawn as a button, still goes where it points.
  await context.route("https://to.ouss.es/**", async route => route.fulfill({ contentType: "text/plain", body: "tip" }));

  const [page] = await Promise.all([context.waitForEvent("page"), tip.click()]);

  await page.waitForLoadState();
  expect(page.url()).toBe("https://to.ouss.es/tip");
});
