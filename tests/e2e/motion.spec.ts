import { clipRows, expect, openClip, record, setPin, test } from "./fixtures";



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

  const row = clipRows(popup).filter({ hasText: "First" }).locator(".clip__main");

  // What opening the popup started, before reduced motion was asked for, is left out: once it's under way.
  await popup.waitForFunction(() => !document.getAnimations().some(animation => animation.playState === "running" && Number(animation.effect?.getTiming().duration) >= 100));
  await popup.evaluate(() => {
    (window as unknown as { started: Set<Animation> }).started = new Set(document.getAnimations());
  });
  await openClip(clipRows(popup).filter({ hasText: "First" }));

  // Nothing the click starts waits or runs for more than an instant, Svelte's transitions (Web Animations) included.
  const longest = await popup.evaluate(() => {
    const { started } = window as unknown as { started: Set<Animation> };
    // The list's and its rows' fade-ins as the popup opened, set up before reduced motion was asked for: on a
    // busy machine they can start running only after the snapshot. The click starts neither.
    const opening = (animation: Animation): boolean => {
      const target = (animation.effect as KeyframeEffect | null)?.target ?? null;

      return animation.constructor === Animation && target !== null && target.matches(".loader__slot, .clip");
    };

    return Math.max(0, ...document.getAnimations().filter(animation => !started.has(animation) && !opening(animation)).map((animation) => {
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

  await openClip(clipRows(popup).first());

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

test("grows a clip's detail out of its row at once, and back into it", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("First", 1, { t: "One" }), "c:bbbbbbbbbb": record("Second", 2, { t: "Two" }) } });

  const popup = await openPopup();
  const cdp = await popup.context().newCDPSession(popup);
  const row = popup.locator("[data-clip-id=aaaaaaaaaa]");
  const standIns = popup.locator("[data-morph]");

  await expect(clipRows(popup)).toHaveCount(2);

  // A tenth of the speed, to look at it on the way.
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
  await openClip(row);

  // On its way: a surface between the row's box and the dialog's, and the title and content travelling, each twice.
  await expect(standIns).toHaveCount(5);

  const [rowBox, surfaceBox, dialogBox] = await Promise.all([row.boundingBox(), standIns.first().boundingBox(), popup.getByRole("dialog").boundingBox()]);

  expect(surfaceBox!.width).toBeGreaterThanOrEqual(Math.min(rowBox!.width, dialogBox!.width) - 1);
  expect(surfaceBox!.width).toBeLessThanOrEqual(Math.max(rowBox!.width, dialogBox!.width) + 1);
  expect(surfaceBox!.height).toBeGreaterThan(rowBox!.height - 1);
  expect(surfaceBox!.height).toBeLessThan(dialogBox!.height + 1);

  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });

  // Open: nothing left of the morph, and the row stepped aside for the detail.
  await expect(standIns).toHaveCount(0);
  await expect(row).toHaveCSS("opacity", "0");

  await popup.keyboard.press("Escape");
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(standIns).toHaveCount(0);
  await expect(row).toHaveCSS("opacity", "1");
});

test("turns back from wherever the morph got to when closed at once", async ({ seed, openPopup }) => {
  await seed({ sync: { "c:aaaaaaaaaa": record("First", 1, { t: "One" }) } });

  const popup = await openPopup();
  const cdp = await popup.context().newCDPSession(popup);
  const row = popup.locator("[data-clip-id=aaaaaaaaaa]");

  await expect(clipRows(popup)).toHaveCount(1);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
  await openClip(row);
  await expect(popup.locator("[data-morph]")).not.toHaveCount(0);
  await popup.keyboard.press("Escape");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });

  await expect(popup.getByRole("dialog")).toHaveCount(0);
  await expect(popup.locator("[data-morph]")).toHaveCount(0);
  await expect(row).toHaveCSS("opacity", "1");
});

test("grows a new clip out of the new clip action, its label becoming the heading, and nothing at all with reduced motion", async ({ popup }) => {
  const cdp = await popup.context().newCDPSession(popup);
  const action = popup.locator(".add");

  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
  await popup.getByRole("button", { name: /save a new clip/i }).click();

  // The surface, and the label and heading crossfading.
  await expect(popup.locator("[data-morph]")).toHaveCount(3);
  await expect(popup.locator("[data-morph]").nth(1)).toHaveText("Save a new clip...");
  await expect(popup.locator("[data-morph]").nth(2)).toHaveText("Create Clip");

  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await expect(popup.locator("[data-morph]")).toHaveCount(0);
  await expect(action).toHaveCSS("opacity", "0");
  await popup.keyboard.press("Escape");
  await expect(action).toHaveCSS("opacity", "1");

  await popup.emulateMedia({ reducedMotion: "reduce" });
  await popup.getByRole("button", { name: /save a new clip/i }).click();
  await expect(popup.getByRole("dialog", { name: "Create Clip" })).toBeVisible();
  await expect(popup.locator("[data-morph]")).toHaveCount(0);
});
