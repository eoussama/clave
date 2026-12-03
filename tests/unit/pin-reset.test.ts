import type { TMemoryArea } from "./helpers";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseBackup } from "~/lib/clips/backup";
import { decodeClip, encodeClip, isClipRecord, isOrphaned } from "~/lib/clips/model";
import { mergeSettingsDoc, parseSettings } from "~/lib/clips/settings";

import { contents, createDevice, fields } from "./helpers";



beforeEach(() => {
  // Keep the repository's own flush timers from firing; tests flush explicitly.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const pin = { salt: "c2FsdA==", hash: "aGFzaA==", iterations: 10 };

/**
 * Lists the clip keys stored in an area.
 *
 * @param area The storage area.
 * @returns The keys, sorted.
 */
function clipKeys(area: TMemoryArea): Array<string> {
  return [...area.data.keys()].filter(key => key.startsWith("c:")).sort();
}

/**
 * Tells whether an area holds any sensitive clip.
 *
 * @param area The storage area.
 * @returns Whether it does.
 */
function holdsSensitive(area: TMemoryArea): boolean {
  return clipKeys(area).some(key => (area.data.get(key) as { s?: number }).s === 1);
}

describe("the count of PIN resets", () => {
  it("reads a count of resets, and none from anything else", () => {
    expect(parseSettings({ pinResets: 3 }).pinResets).toBe(3);

    for (const value of [0, -1, 1.5, "2", null, Number.MAX_SAFE_INTEGER + 1]) {
      expect(parseSettings({ pinResets: value }).pinResets).toBe(0);
    }
  });

  it("counts a reset made here on top of one made elsewhere meanwhile as one more", () => {
    // Reset elsewhere too, and a new PIN set there.
    expect(mergeSettingsDoc({ pin: null, pinResets: 1 }, { pin }, { pin: { ...pin, hash: "bmV3" }, pinResets: 1 })).toEqual({ pin: null, pinResets: 2 });
    // More resets here than elsewhere: the count from here stands.
    expect(mergeSettingsDoc({ pinResets: 3 }, {}, { pinResets: 1, theme: "dark" })).toEqual({ pinResets: 3, theme: "dark" });
    // A reset here only, with another setting changed elsewhere: one more than before.
    expect(mergeSettingsDoc({ pin: null, pinResets: 1 }, { pin }, { pin, theme: "dark" })).toEqual({ pin: null, pinResets: 1, theme: "dark" });
  });

  it("takes the count from sync when the reset was made elsewhere", () => {
    expect(mergeSettingsDoc({ theme: "light", pinResets: 1 }, { pinResets: 1 }, { pinResets: 2 })).toEqual({ theme: "light", pinResets: 2 });
  });
});

describe("stamps on sensitive clips", () => {
  const base = { title: "", content: "x", tags: [], createdAt: 1, updatedAt: 1 };
  const record = { b: "x", c: 1, u: 1 };

  it("stamps a sensitive clip with the resets made before it, and nothing else", () => {
    expect(encodeClip({ ...base, sensitive: true }, 2)).toEqual({ ...record, s: 1, r: 2 });
    expect(encodeClip({ ...base, sensitive: true }, 0)).toEqual({ ...record, s: 1 });
    expect(encodeClip({ ...base, sensitive: true })).toEqual({ ...record, s: 1 });
    expect(encodeClip({ ...base, sensitive: false }, 2)).toEqual(record);
  });

  it("reads a stamp as a field it knows, and refuses one that isn't a whole number", () => {
    expect(decodeClip("a", { ...record, s: 1, r: 2 }, "sync").extra).toEqual({});
    expect(isClipRecord({ ...record, s: 1, r: 2 })).toBe(true);
    expect(isClipRecord({ ...record, s: 1, r: 1.5 })).toBe(false);
    expect(isClipRecord({ ...record, s: 1, r: "1" })).toBe(false);
  });

  it("tells the sensitive clips saved before the last reset", () => {
    expect(isOrphaned({ ...record, s: 1 }, 1)).toBe(true);
    expect(isOrphaned({ ...record, s: 1, r: 1 }, 2)).toBe(true);
    expect(isOrphaned({ ...record, s: 1, r: 1 }, 1)).toBe(false);
    expect(isOrphaned({ ...record, s: 1, r: 2 }, 1)).toBe(false);
    expect(isOrphaned({ ...record, s: 1 }, 0)).toBe(false);
    expect(isOrphaned(record, 3)).toBe(false);
  });
});

describe("a PIN reset", () => {
  it("deletes the sensitive clips on this device, wherever they are, and keeps the rest", async () => {
    const device = createDevice();

    await device.repository.saveSettings({ pin });
    await device.repository.add(fields("Synced secret", { sensitive: true }));

    const kept = await device.repository.add(fields("Kept secret", { sensitive: true }));
    const open = await device.repository.add(fields("Public"));

    await device.repository.flush();
    await device.repository.setSynced(kept.id, false);
    await device.repository.flush();
    await device.repository.add(fields("Queued secret", { sensitive: true }));

    await device.repository.resetPin();

    const snapshot = await device.repository.load();

    expect(snapshot.clips.map(clip => clip.content)).toEqual(["Public"]);
    expect(snapshot.settings).toMatchObject({ pin: null, pinResets: 1 });

    await device.repository.flush();

    expect(clipKeys(device.sync)).toEqual([`c:${open.id}`]);
    expect(clipKeys(device.local)).toEqual([]);
    expect(device.local.data.get("outbox")).toEqual({});
    expect(device.sync.data.get("settings")).toEqual({ pin: null, vault: null, pinResets: 1 });
  });

  it("deletes the sensitive clips another device kept to itself or hadn't synced yet, once it hears of the reset", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });
    const kept = await two.repository.add(fields("Kept on two", { sensitive: true }));

    await two.repository.setSynced(kept.id, false);
    await two.repository.flush();
    await two.repository.add(fields("Queued on two", { sensitive: true }));
    await two.repository.add(fields("Public on two"));
    // Waiting on two for room in sync, which the reset is about to free.
    await two.local.set({ "c:waiting": { b: "Waiting on two", c: 1, u: 1, s: 1 } });

    await one.repository.resetPin();
    await one.repository.flush();

    expect(await contents(two)).toEqual(["Public on two"]);

    await two.repository.flush();

    expect(clipKeys(two.local)).toEqual([]);
    expect(holdsSensitive(one.sync)).toBe(false);
    expect(await contents(one)).toEqual(["Public on two"]);
  });

  it("hides and deletes a sensitive clip synced by a device that hadn't heard of the reset", async () => {
    const device = createDevice();

    await device.repository.resetPin();
    await device.repository.flush();

    // Saved offline on a device that still had the old PIN, and synced once it was back.
    await device.sync.set({ "c:stale": { b: "Old secret", c: 1, u: 1, s: 1 } });

    expect(await contents(device)).toEqual([]);

    await device.repository.flush();

    expect(device.sync.data.has("c:stale")).toBe(false);
  });

  it("shows and keeps a sensitive clip saved after a reset this device hasn't heard of yet", async () => {
    const device = createDevice();

    await device.sync.set({ "c:newer": { b: "New secret", c: 1, u: 1, s: 1, r: 1 } });

    expect(await contents(device)).toEqual(["New secret"]);

    await device.repository.flush();

    expect(device.sync.data.has("c:newer")).toBe(true);
  });

  it("keeps a clip's stamp through edits on a device that hasn't heard of the reset yet", async () => {
    const device = createDevice();

    await device.sync.set({ "c:newer": { b: "New secret", c: 1, u: 1, s: 1, r: 1 } });
    await device.repository.update("newer", { title: "Named" });
    await device.repository.setSynced("newer", false);

    expect(device.local.data.get("c:newer")).toMatchObject({ t: "Named", s: 1, r: 1, k: 1 });
  });

  it("counts a reset made here on top of one made elsewhere meanwhile, so the clips saved after that one go too", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });

    await one.repository.saveSettings({ pin });
    await one.repository.flush();

    // Reset here, not synced yet.
    await one.repository.resetPin();

    // Meanwhile, reset there too, a new PIN set, and a sensitive clip saved under it.
    await two.repository.resetPin();
    await two.repository.saveSettings({ pin: { ...pin, hash: "bmV3" } });
    await two.repository.add(fields("Under the new PIN", { sensitive: true }));
    await two.repository.flush();

    await one.repository.flush();

    expect(one.sync.data.get("settings")).toMatchObject({ pin: null, pinResets: 2 });
    expect(clipKeys(one.sync)).toEqual([]);
    expect(await contents(two)).toEqual([]);
  });

  it("keeps the sensitive clips saved after the reset, on every device, through later flushes", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });

    await one.repository.resetPin();
    await one.repository.flush();
    await one.repository.saveSettings({ pin });
    await one.repository.add(fields("Synced after", { sensitive: true }));

    const kept = await two.repository.add(fields("Kept after", { sensitive: true }));

    await two.repository.setSynced(kept.id, false);

    for (const device of [one, two, one, two]) {
      await device.repository.flush();
    }

    expect(await contents(one)).toEqual(["Synced after"]);
    expect((await contents(two)).sort()).toEqual(["Kept after", "Synced after"]);
  });

  it("stamps a clip turned sensitive after the reset, and one imported then", async () => {
    const device = createDevice();

    await device.repository.resetPin();

    const plain = await device.repository.add(fields("Plain"));
    const backup = parseBackup(JSON.stringify({ app: "clave", version: 1, clips: [{ id: "imported", content: "Imported", sensitive: true }] }));

    await device.repository.update(plain.id, { sensitive: true });
    await device.repository.importClips(backup.clips, "merge");
    await device.repository.flush();

    expect(device.sync.data.get(`c:${plain.id}`)).toMatchObject({ s: 1, r: 1 });
    expect(device.sync.data.get("c:imported")).toMatchObject({ s: 1, r: 1 });
    expect((await contents(device)).sort()).toEqual(["Imported", "Plain"]);
  });

  it("deletes the sensitive clips with sync off, too", async () => {
    const device = createDevice({ noSync: true });

    await device.repository.add(fields("Secret", { sensitive: true }));
    await device.repository.add(fields("Public"));
    await device.repository.resetPin();

    expect(await contents(device)).toEqual(["Public"]);

    await device.repository.flush();

    expect(clipKeys(device.local)).toHaveLength(1);
    expect(holdsSensitive(device.local)).toBe(false);
  });
});
