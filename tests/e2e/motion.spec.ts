import { clipRows, expect, record, setPin, test } from "./fixtures";



test("stops everything animated when reduced motion is asked for", async ({ popup }) => {
  const shine = popup.locator(".add--shine");

  await expect.poll(async () => shine.evaluate(element => getComputedStyle(element, "::before").animationIterationCount)).toBe("infinite");

  await popup.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => shine.evaluate(element => getComputedStyle(element, "::before").animationIterationCount)).toBe("1");
  expect(await shine.evaluate(element => Number.parseFloat(getComputedStyle(element, "::before").animationDuration))).toBeLessThan(0.001);
});

test("still opens and closes a clip, and hands focus back, with reduced motion", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("First", 1), "c:bbbbbbbbbb": record("Second", 2) } });

  const popup = await openPopup();

  await popup.emulateMedia({ reducedMotion: "reduce" });

  const row = clipRows(popup).filter({ hasText: "First" }).locator(".clip__open");

  // What opening the popup started, before reduced motion was asked for, is left out.
  await popup.evaluate(() => {
    (window as unknown as { started: Set<Animation> }).started = new Set(document.getAnimations());
  });
  await row.click();

  // Nothing the click starts waits or runs for more than an instant, Svelte's transitions (Web Animations) included.
  const longest = await popup.evaluate(() => {
    const { started } = window as unknown as { started: Set<Animation> };

    return Math.max(0, ...document.getAnimations().filter(animation => !started.has(animation)).map((animation) => {
      const timing = animation.effect?.getTiming();

      return Number(timing?.duration ?? 0) + Number(timing?.delay ?? 0);
    }));
  });

  expect(longest).toBeLessThan(1);
  await expect(popup.getByRole("dialog", { name: "Clip Detail" })).toBeVisible();
  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(row).toBeFocused();

  // Started from the row with N, a new clip hands focus back to the row too.
  await popup.keyboard.press("n");
  await expect(popup.getByRole("dialog", { name: "Create Clip" })).toBeVisible();
  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(row).toBeFocused();
});

test("closes the PIN prompt over a clip on its own, with reduced motion", async ({ seed, openPopup, relock }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("hunter2", 1, { t: "Wi-Fi", s: 1 }) } });

  const popup = await openPopup();

  await setPin(popup, "4821");
  await relock();
  await popup.reload();
  await popup.emulateMedia({ reducedMotion: "reduce" });

  await clipRows(popup).first().locator(".clip__open").click();

  const detail = popup.getByRole("dialog", { name: "Clip Detail" });
  const prompt = popup.getByRole("dialog", { name: "Enter your PIN" });

  await detail.getByRole("button", { name: "Toggle visibility" }).click();
  await expect(prompt).toBeVisible();

  await popup.keyboard.press("Escape");
  await expect(prompt).toBeHidden();
  await expect(detail).toBeVisible();

  await popup.keyboard.press("Escape");
  await expect(detail).toBeHidden();
});
