import type { TDevice } from "./helpers";
import type { TClip } from "~/lib/clips/model";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { parseBackup } from "~/lib/clips/backup";
import { ClipError } from "~/lib/clips/errors";
import { DEFAULT_SYNC_LIMITS, FLUSH_ALARM, SAFETY } from "~/lib/clips/limits";
import { encodeClip, ID_PATTERN } from "~/lib/clips/model";
import { areaBytes, itemBytes } from "~/lib/clips/size";
import { createClipRepository, stampAfter } from "~/lib/clips/sync-repository";

import { contents, createDevice, fields, memoryArea } from "./helpers";



beforeEach(() => {
  // Keep the repository's own flush timers from firing; tests flush explicitly.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * Adds clips one after another, a second apart, so their order is known.
 *
 * @param device The device.
 * @param texts The contents, oldest first.
 * @returns The clips.
 */
async function addAll(device: TDevice, texts: ReadonlyArray<string>): Promise<Array<TClip>> {
  const added: Array<TClip> = [];

  for (const text of texts) {
    device.clock.now += 1_000;
    added.push(await device.repository.add(fields(text)));
  }

  return added;
}

/**
 * Counts the clips in sync.
 *
 * @param device The device.
 * @returns How many.
 */
function syncedClips(device: TDevice): number {
  return [...device.sync.data.keys()].filter(key => key.startsWith("c:")).length;
}

describe("basic operations", () => {
  it("adds clips and keeps them pending until flushed", async () => {
    const device = createDevice();

    await addAll(device, ["First", "Second"]);

    let snapshot = await device.repository.load();

    // Newest first.
    expect(snapshot.clips.map(clip => clip.content)).toEqual(["Second", "First"]);
    expect(snapshot.clips.every(clip => clip.pending && clip.location === "sync")).toBe(true);
    expect(snapshot.status.pending).toBe(2);
    expect(device.alarms.create).toHaveBeenCalledWith(FLUSH_ALARM, expect.anything());

    await device.repository.flush();
    snapshot = await device.repository.load();

    expect(snapshot.clips.some(clip => clip.pending)).toBe(false);
    expect(snapshot.status.pending).toBe(0);
    expect(device.sync.data.get("meta")).toEqual({ v: 1 });
    expect([...device.sync.data.keys()].filter(key => key.startsWith("c:"))).toHaveLength(2);
    expect(device.alarms.clear).toHaveBeenCalledWith(FLUSH_ALARM);
  });

  it("cleans up what is typed, and keeps clipboard text exactly", async () => {
    const device = createDevice();
    const clip = await device.repository.add({ title: "  My\n title ", content: "  two\n  lines ", tags: ["Work", " work", "a;b", ""], sensitive: true });

    expect(clip).toMatchObject({ title: "My title", content: "  two\n  lines ", tags: ["work", "ab"], sensitive: true });
  });

  it("refuses blank content", async () => {
    const device = createDevice();

    await expect(device.repository.add(fields(" \n\t "))).rejects.toThrow(ClipError);
  });

  it("updates a clip, and ignores updates that change nothing", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["Old"]);

    await device.repository.flush();
    await device.repository.update(clip!.id, { content: "New", title: "Title" });

    let [stored] = (await device.repository.load()).clips;

    expect(stored).toMatchObject({ content: "New", title: "Title", pending: true });
    expect(stored!.updatedAt).toBeGreaterThan(clip!.updatedAt);

    await device.repository.flush();

    const set = vi.spyOn(device.local, "set");

    await device.repository.update(clip!.id, { content: "New" });
    expect(set).not.toHaveBeenCalled();

    [stored] = (await device.repository.load()).clips;
    expect(stored!.pending).toBe(false);
  });

  it("refuses to change a clip that's gone, or to blank its content", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["Text"]);

    await expect(device.repository.update("missing", { content: "x" })).rejects.toMatchObject({ code: "not-found" });
    await expect(device.repository.update(clip!.id, { content: "  " })).rejects.toMatchObject({ code: "empty" });
  });

  it("deletes a clip from sync and from the device", async () => {
    const device = createDevice();
    const [first, second] = await addAll(device, ["A", "B"]);

    await device.repository.flush();

    expect(await device.repository.remove(first!.id)).toMatchObject({ content: "A" });
    expect(await contents(device)).toEqual(["B"]);

    await device.repository.flush();
    expect(device.sync.data.has(`c:${first!.id}`)).toBe(false);
    expect(device.sync.data.has(`c:${second!.id}`)).toBe(true);
    expect(await device.repository.remove(first!.id)).toBeNull();
  });

  it("deletes a clip that lives on the device only", async () => {
    const device = createDevice({ noSync: true });
    const [clip] = await addAll(device, ["Local"]);

    expect(device.local.data.has(`c:${clip!.id}`)).toBe(true);

    await device.repository.remove(clip!.id);

    expect(device.local.data.has(`c:${clip!.id}`)).toBe(false);
    expect(await contents(device)).toEqual([]);
  });

  it("drops a pending clip deleted before it was ever synced, without a sync write", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);
    const remove = vi.spyOn(device.sync, "remove");

    await device.repository.remove(clip!.id);
    await device.repository.flush();

    expect(remove).not.toHaveBeenCalled();
    expect(await contents(device)).toEqual([]);
  });

  it("keeps fields a newer version stored", async () => {
    const device = createDevice();

    await device.sync.set({ "c:abc": { ...encodeClip({ ...fields("Text"), createdAt: 1, updatedAt: 1 }), z: "future" } });

    const [clip] = (await device.repository.load()).clips;

    expect(clip!.extra).toEqual({ z: "future" });

    await device.repository.update("abc", { title: "Named" });
    await device.repository.flush();

    expect(device.sync.data.get("c:abc")).toMatchObject({ z: "future", t: "Named" });
  });
});

describe("write limits", () => {
  it("batches every pending change into one sync write", async () => {
    const device = createDevice();
    const set = vi.spyOn(device.sync, "set");

    await addAll(device, ["A", "B", "C", "D"]);
    await device.repository.flush();

    expect(set).toHaveBeenCalledTimes(1);
  });

  it("waits instead of writing when the rate budget is spent", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, writesPerMinute: 2 } });
    const set = vi.spyOn(device.sync, "set");

    await addAll(device, ["A"]);
    await device.repository.flush();
    await addAll(device, ["B"]);
    await device.repository.flush();

    expect(set).toHaveBeenCalledTimes(1);

    const { status } = await device.repository.load();

    expect(status.pending).toBe(1);
    expect(status.retryAt).toBeGreaterThan(device.clock.now);

    device.clock.now += 61_000;
    await device.repository.flush();
    expect(set).toHaveBeenCalledTimes(2);
    expect((await device.repository.load()).status.pending).toBe(0);
  });

  it("keeps changes pending and retries when the browser reports a rate limit", async () => {
    const device = createDevice();

    await addAll(device, ["A"]);
    vi.spyOn(device.sync, "set").mockRejectedValueOnce(new Error("MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await device.repository.flush();

    const { status, clips } = await device.repository.load();

    expect(status.pending).toBe(1);
    expect(status.retryAt).not.toBeNull();
    expect(clips[0]).toMatchObject({ content: "A", pending: true });
    expect(device.alarms.create).toHaveBeenLastCalledWith(FLUSH_ALARM, { delayInMinutes: 1 });

    await device.repository.flush();
    expect((await device.repository.load()).status).toMatchObject({ pending: 0, retryAt: null });
  });

  it("retries when a sync removal fails", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);

    await device.repository.flush();
    await device.repository.remove(clip!.id);
    vi.spyOn(device.sync, "remove").mockRejectedValueOnce(new Error("Network down"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await device.repository.flush();
    expect((await device.repository.load()).status.pending).toBe(1);

    await device.repository.flush();
    expect((await device.repository.load()).status.pending).toBe(0);
    expect(device.sync.data.has(`c:${clip!.id}`)).toBe(false);
  });

  it("flushes on its own once a change settles, and reports a failure without throwing", async () => {
    const device = createDevice();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await addAll(device, ["A"]);
    await vi.runOnlyPendingTimersAsync();
    expect((await device.repository.load()).status.pending).toBe(0);

    await device.repository.update((await device.repository.load()).clips[0]!.id, { content: "B" });
    vi.spyOn(device.local, "get").mockRejectedValueOnce(new Error("Disk gone"));
    await vi.runOnlyPendingTimersAsync();

    expect(error).toHaveBeenCalled();
  });
});

describe("quota", () => {
  // Room for the meta key and roughly three small clips.
  const tiny = { ...DEFAULT_SYNC_LIMITS, quotaBytes: 220 };

  it("keeps new clips on the device when sync is nearly full", async () => {
    const device = createDevice({ limits: tiny });

    for (const text of ["one", "two", "three", "four", "five"]) {
      await addAll(device, [text]);
      await device.repository.flush();
    }

    const { clips, status } = await device.repository.load();

    expect(clips.map(clip => clip.content)).toEqual(["five", "four", "three", "two", "one"]);
    expect(status.deviceOnly).toBeGreaterThan(0);
    expect(status.usage.bytes).toBeLessThanOrEqual(tiny.quotaBytes);
    expect(clips[0]!.location).toBe("device");
  });

  it("keeps a clip too large for one sync item on the device", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("x".repeat(9_000)));

    expect(clip.location).toBe("device");
    await device.repository.flush();
    expect(device.sync.data.has(`c:${clip.id}`)).toBe(false);
  });

  it("moves device-only clips to sync once space frees up", async () => {
    const device = createDevice({ limits: tiny });
    const added: Array<TClip> = [];

    for (const text of ["one", "two", "three", "four", "five"]) {
      added.push(...await addAll(device, [text]));
      await device.repository.flush();
    }

    expect((await device.repository.load()).status.deviceOnly).toBeGreaterThan(0);

    await device.repository.remove(added[0]!.id);
    await device.repository.remove(added[1]!.id);
    await device.repository.flush();

    const { clips, status } = await device.repository.load();

    expect(clips.map(clip => clip.content)).toEqual(["five", "four", "three"]);
    expect(status.deviceOnly).toBe(0);
    expect([...device.local.data.keys()].filter(key => key.startsWith("c:"))).toEqual([]);
  });

  it("moves an edited clip to the device when it no longer fits", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, quotaBytes: 200 } });
    const clip = await device.repository.add(fields("short"));

    await device.repository.flush();
    await device.repository.update(clip.id, { content: "x".repeat(400) });
    await device.repository.flush();

    const [stored] = (await device.repository.load()).clips;

    expect(stored).toMatchObject({ location: "device", content: "x".repeat(400) });
    expect(device.sync.data.has(`c:${clip.id}`)).toBe(false);
  });

  it("falls back to the device when the browser reports sync is full", async () => {
    const device = createDevice();

    await addAll(device, ["A"]);
    vi.spyOn(device.sync, "set").mockRejectedValueOnce(new Error("QUOTA_BYTES quota exceeded"));

    await device.repository.flush();

    const { clips, status } = await device.repository.load();

    expect(clips).toMatchObject([{ content: "A", location: "device", pending: false }]);
    expect(status.pending).toBe(0);
  });

  it("keeps everything on the device when sync stays full", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);

    await device.repository.flush();
    await device.repository.update(clip!.id, { content: "B" });
    vi.spyOn(device.sync, "set").mockRejectedValue(new Error("QUOTA_BYTES quota exceeded"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await device.repository.flush();

    const { clips } = await device.repository.load();

    expect(clips).toMatchObject([{ content: "B", location: "device" }]);
    expect(device.sync.data.has(`c:${clip!.id}`)).toBe(false);
  });

  it("rewrites a meta key it doesn't recognize", async () => {
    const device = createDevice();

    await device.sync.set({ meta: "garbage" });
    await addAll(device, ["A"]);
    await device.repository.flush();

    expect(device.sync.data.get("meta")).toEqual({ v: 1 });
  });

  it("never overwrites another version's meta key", async () => {
    const device = createDevice();

    await device.sync.set({ meta: { v: 7 } });
    await addAll(device, ["A"]);
    await device.repository.flush();

    expect(device.sync.data.get("meta")).toEqual({ v: 7 });
  });
});

describe("choosing what syncs", () => {
  it("keeps a clip on the device when sync is turned off for it, and frees its sync space", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);

    await device.repository.flush();
    await device.repository.setSynced(clip!.id, false);
    await device.repository.flush();

    const [stored] = (await device.repository.load()).clips;

    expect(stored).toMatchObject({ location: "device", keepOnDevice: true });
    expect(device.sync.data.has(`c:${clip!.id}`)).toBe(false);

    // Edits and flushes leave it there.
    await device.repository.update(clip!.id, { content: "B" });
    await device.repository.flush();
    expect((await device.repository.load()).clips[0]).toMatchObject({ location: "device", keepOnDevice: true, content: "B" });
  });

  it("moves a clip back to sync when sync is turned on for it", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);

    await device.repository.setSynced(clip!.id, false);
    await device.repository.setSynced(clip!.id, true);
    await device.repository.flush();

    expect((await device.repository.load()).clips[0]).toMatchObject({ location: "sync", keepOnDevice: false });
    expect(device.sync.data.has(`c:${clip!.id}`)).toBe(true);
  });

  it("refuses to sync a clip that doesn't fit", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("x".repeat(9_000)));

    await expect(device.repository.setSynced(clip.id, true)).rejects.toMatchObject({ code: "sync-full" });
  });

  it("refuses to sync anything when sync is unavailable", async () => {
    const device = createDevice({ noSync: true });
    const [clip] = await addAll(device, ["A"]);

    await expect(device.repository.setSynced(clip!.id, true)).rejects.toMatchObject({ code: "sync-unavailable" });
  });

  it("ignores choices that change nothing", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);
    const set = vi.spyOn(device.local, "set");

    await device.repository.setSynced(clip!.id, true);
    expect(set).not.toHaveBeenCalled();

    await device.repository.setSynced(clip!.id, false);
    set.mockClear();
    await device.repository.setSynced(clip!.id, false);
    expect(set).not.toHaveBeenCalled();
  });
});

describe("without sync", () => {
  it("stores everything on the device when the browser has no sync storage", async () => {
    const device = createDevice({ noSync: true });

    await addAll(device, ["A"]);
    await device.repository.flush();

    const { clips, status } = await device.repository.load();

    expect(status.mode).toBe("local");
    expect(clips).toMatchObject([{ content: "A", location: "device" }]);
  });

  it("switches to the device when sync turns out to be disabled", async () => {
    const device = createDevice();

    vi.spyOn(device.sync, "get").mockRejectedValue(new Error("storage.sync is disabled"));
    await addAll(device, ["A"]);

    const { clips, status } = await device.repository.load();

    expect(status.mode).toBe("local");
    expect(clips[0]!.location).toBe("device");
  });

  it("gives up on a sync read that fails for another reason", async () => {
    const device = createDevice();

    vi.spyOn(device.sync, "get").mockRejectedValue(new Error("Boom"));
    await expect(device.repository.load()).rejects.toThrow("Boom");
  });

  it("moves pending clips to the device when a sync write says sync is unavailable", async () => {
    const device = createDevice();
    const [kept, deleted] = await addAll(device, ["A", "B"]);

    await device.repository.flush();
    await device.repository.update(kept!.id, { content: "A2" });
    await device.repository.remove(deleted!.id);
    vi.spyOn(device.sync, "remove").mockRejectedValueOnce(new Error("Sync is not enabled"));

    await device.repository.flush();

    expect(device.local.data.get(`c:${kept!.id}`)).toMatchObject({ b: "A2" });
    // The deletion waits for sync to come back.
    expect(device.local.data.get("outbox")).toEqual({ [deleted!.id]: expect.objectContaining({ op: "delete" }) });
  });
});

describe("deletes in the queue", () => {
  it("deletes a synced clip that still has an edit waiting, and notes the newest version", async () => {
    const device = createDevice();
    const [clip] = await addAll(device, ["A"]);

    await device.repository.flush();
    device.clock.now += 1_000;
    await device.repository.update(clip!.id, { content: "B" });
    await device.repository.remove(clip!.id);

    expect(device.local.data.get("outbox")).toEqual({ [clip!.id]: { op: "delete", u: device.clock.now } });

    await device.repository.flush();
    expect(device.sync.data.has(`c:${clip!.id}`)).toBe(false);
  });

  it("treats a queued delete without a version as the latest word", async () => {
    const device = createDevice();

    await device.sync.set({ "c:old": encodeClip({ ...fields("Old"), createdAt: 1, updatedAt: 9_999_999 }) });
    await device.local.set({ outbox: { old: { op: "delete" } } });

    expect(await contents(device)).toEqual([]);

    await device.repository.flush();
    expect(device.sync.data.has("c:old")).toBe(false);
  });

  it("retries on its own once the wait is over", async () => {
    const device = createDevice();

    await addAll(device, ["A"]);
    vi.spyOn(device.sync, "set").mockRejectedValueOnce(new Error("Network down"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await device.repository.flush();
    expect((await device.repository.load()).status.pending).toBe(1);

    await vi.advanceTimersByTimeAsync(60_000);
    expect((await device.repository.load()).status.pending).toBe(0);
  });
});

describe("several devices", () => {
  it("shows clips added on another device", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });

    await addAll(one, ["From one"]);
    await one.repository.flush();

    expect(await contents(two)).toEqual(["From one"]);
  });

  it("keeps an edit made on another device after a delete was queued here", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });
    const [clip] = await addAll(one, ["A"]);

    await one.repository.flush();
    await one.repository.remove(clip!.id);

    two.clock.now = one.clock.now + 5_000;
    await two.repository.update(clip!.id, { content: "Edited" });
    await two.repository.flush();

    expect(await contents(one)).toEqual(["Edited"]);

    await one.repository.flush();
    expect(await contents(one)).toEqual(["Edited"]);
    expect(one.sync.data.has(`c:${clip!.id}`)).toBe(true);
  });

  it("drops a queued edit overtaken by a newer one from another device", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });
    const [clip] = await addAll(one, ["A"]);

    await one.repository.flush();
    await one.repository.update(clip!.id, { content: "Older" });

    two.clock.now = one.clock.now + 5_000;
    await two.repository.update(clip!.id, { content: "Newer" });
    await two.repository.flush();

    expect(await contents(one)).toEqual(["Newer"]);
    await one.repository.flush();
    expect(await contents(one)).toEqual(["Newer"]);
  });

  it("keeps the newer copy when a clip is left in both areas", async () => {
    const device = createDevice();
    const record = encodeClip({ ...fields("Sync"), createdAt: 1, updatedAt: 10 });

    await device.sync.set({ "c:x": record, "c:y": record });
    await device.local.set({ "c:x": { ...record, b: "Device", u: 20 }, "c:y": { ...record, b: "Old", u: 5 } });

    expect(await contents(device)).toEqual(["Device", "Sync"]);

    await device.repository.flush();

    expect(device.sync.data.has("c:x")).toBe(false);
    expect(device.local.data.has("c:y")).toBe(false);
  });
});

describe("outbox and timestamps", () => {
  it("skips malformed queue entries and records", async () => {
    const device = createDevice();

    await device.local.set({
      "outbox": { a: { op: "put", record: { b: 1 } }, b: { op: "delete", u: "x" }, c: "nope", d: { op: "delete" } },
      "c:bad": { b: "no times" },
      "c:": { b: "no id", c: 1, u: 1 },
    });

    const { clips, status } = await device.repository.load();

    expect(clips).toEqual([]);
    expect(status.pending).toBe(1);
  });

  it("reads a missing or broken queue as empty", async () => {
    const device = createDevice();

    await device.local.set({ outbox: "broken" });
    expect((await device.repository.load()).status.pending).toBe(0);
  });

  it("stamps an edit after the version it replaces, even when this clock runs behind", () => {
    expect(stampAfter(100, 50)).toBe(101);
    expect(stampAfter(100, 500)).toBe(500);
  });
});

describe("subscribe", () => {
  it("ignores unrelated keys and areas, and stops after unsubscribing", async () => {
    const device = createDevice();
    const listener = vi.fn();
    const stop = device.repository.subscribe(listener);

    for (const changed of device.listeners) {
      changed({ other: {} }, "local");
      changed({ "c:abc": {} }, "managed");
      changed({ "c:abc": {} }, "sync");
      changed({ outbox: {} }, "local");
    }

    expect(listener.mock.calls).toEqual([["sync"], ["local"]]);

    stop();
    await addAll(device, ["A"]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("follows nothing when the browser can't report changes", () => {
    const device = createDevice({ onChanged: undefined });

    const stop = device.repository.subscribe(vi.fn());

    expect(stop).toBeTypeOf("function");
    expect(stop()).toBeUndefined();
  });
});

describe("browser wiring", () => {
  it("creates a repository on the browser's storage areas", async () => {
    // A clean browser: writes logged by tests before (in the write budget) would hold this flush back.
    fakeBrowser.reset();

    const repository = createClipRepository();

    await repository.add(fields("Real"));
    await repository.flush();

    expect((await repository.load()).clips.map(clip => clip.content)).toEqual(["Real"]);
    expect(Object.keys(await fakeBrowser.storage.sync.get(null))).toContain("meta");
  });

  it("works with the default limits and clock", async () => {
    const local = memoryArea();
    const { SyncClipRepository } = await import("~/lib/clips/sync-repository");
    const repository = new SyncClipRepository({ sync: undefined, local, session: memoryArea("session"), alarms: { create: vi.fn(), clear: vi.fn() } });

    const clip = await repository.add(fields("Default"));

    expect(clip.createdAt).toBeGreaterThan(0);
    expect((await repository.load()).status.usage.quotaBytes).toBe(DEFAULT_SYNC_LIMITS.quotaBytes);
  });
});

describe("quota boundaries", () => {
  const META_BYTES = itemBytes("meta", { v: 1 });

  /**
   * Measures what a one-letter clip takes in sync; each more letter takes one more byte.
   *
   * @returns The bytes.
   */
  async function oneLetterBytes(): Promise<number> {
    const device = createDevice();
    const [clip] = await addAll(device, ["x"]);

    await device.repository.flush();

    const key = `c:${clip!.id}`;

    return itemBytes(key, device.sync.data.get(key));
  }

  it("fills sync right up to its byte budget, and not a byte past it", async () => {
    const limits = { ...DEFAULT_SYNC_LIMITS, quotaBytes: 2_000 };
    const budget = limits.quotaBytes * SAFETY.quotaRatio;
    const letters = budget - META_BYTES - (await oneLetterBytes()) + 1;

    expect(budget).toBe(1_900);

    const fits = createDevice({ limits });

    await addAll(fits, ["x".repeat(letters)]);
    await fits.repository.flush();
    expect(syncedClips(fits)).toBe(1);

    const over = createDevice({ limits });

    await addAll(over, ["x".repeat(letters + 1)]);
    await over.repository.flush();
    expect(syncedClips(over)).toBe(0);
  });

  it("fills sync right up to its item budget, the meta key included, keeping the newest", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, maxItems: SAFETY.reservedItems + 3 } });

    await addAll(device, ["oldest", "middle", "newest"]);
    await device.repository.flush();

    const { clips } = await device.repository.load();

    expect(syncedClips(device)).toBe(2);
    expect(clips.map(clip => [clip.content, clip.location])).toEqual([["newest", "sync"], ["middle", "sync"], ["oldest", "device"]]);
  });

  it("takes a clip exactly as large as one sync item", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, quotaBytesPerItem: await oneLetterBytes() } });

    await addAll(device, ["y", "zz"]);
    await device.repository.flush();

    const { clips } = await device.repository.load();

    expect(clips.map(clip => [clip.content, clip.location])).toEqual([["zz", "device"], ["y", "sync"]]);
  });

  it("frees no item for a clip that never reached sync", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, maxItems: SAFETY.reservedItems + 3 } });

    await addAll(device, ["one", "two", "three"]);
    // Too large for one sync item, and the newest: planned first, it stays on the device.
    await addAll(device, ["x".repeat(DEFAULT_SYNC_LIMITS.quotaBytesPerItem)]);
    await device.repository.flush();

    expect(syncedClips(device)).toBe(2);
  });
});

describe("usage with changes waiting", () => {
  it("counts what sync will hold once the waiting changes are written", async () => {
    const device = createDevice();
    const [, edited, dropped] = await addAll(device, ["keep", "edit", "drop"]);

    await device.repository.flush();

    await addAll(device, ["new"]);
    await device.repository.update(edited!.id, { content: "edited, and longer than before" });
    await device.repository.remove(dropped!.id);
    await device.repository.saveSettings({ theme: "dark" });

    const [temporary] = await addAll(device, ["gone before it was ever synced"]);

    await device.repository.remove(temporary!.id);

    const { usage } = (await device.repository.load()).status;

    await device.repository.flush();

    const bytes = areaBytes(Object.fromEntries(device.sync.data));
    const items = device.sync.data.size;

    expect(usage.bytes).toBe(bytes);
    expect(usage.items).toBe(items);
    expect(usage.ratio).toBe(Math.max(bytes / usage.quotaBytes, items / usage.maxItems));
    expect(usage.ratio).toBeLessThan(1);
  });
});

describe("quota boundaries with settings and moves back to sync", () => {
  it("counts the settings as one sync item, new or already there", async () => {
    const limits = { ...DEFAULT_SYNC_LIMITS, maxItems: SAFETY.reservedItems + 3 };
    const fresh = createDevice({ limits });

    await fresh.repository.saveSettings({ theme: "dark" });
    await addAll(fresh, ["older", "newer"]);
    await fresh.repository.flush();
    expect(syncedClips(fresh)).toBe(1);

    const again = createDevice({ limits });

    await again.repository.saveSettings({ theme: "dark" });
    await again.repository.flush();
    await again.repository.saveSettings({ theme: "light" });
    await addAll(again, ["older", "newer"]);
    await again.repository.flush();
    expect(syncedClips(again)).toBe(1);
  });

  it("moves device-only clips back to sync one item at a time, as space allows", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, maxItems: SAFETY.reservedItems + 2 } });
    const [, , newest] = await addAll(device, ["oldest", "middle", "newest"]);

    await device.repository.flush();
    expect(syncedClips(device)).toBe(1);

    await device.repository.remove(newest!.id);
    await device.repository.flush();

    const { clips } = await device.repository.load();

    expect(clips.map(clip => [clip.content, clip.location])).toEqual([["middle", "sync"], ["oldest", "device"]]);
  });

  it("moves device-only clips back to sync only below the move-back share of the byte quota", async () => {
    const limits = { ...DEFAULT_SYNC_LIMITS, quotaBytes: 2_000 };
    const promoteBytes = limits.quotaBytes * SAFETY.promoteRatio;
    const probe = createDevice();
    const [probed] = await addAll(probe, ["x"]);

    await probe.repository.flush();

    const key = `c:${probed!.id}`;
    const oneLetter = itemBytes(key, probe.sync.data.get(key));
    const meta = itemBytes("meta", { v: 1 });

    expect(promoteBytes).toBe(1_700);

    for (const [extra, expected] of [[0, "sync"], [1, "device"]] as const) {
      const device = createDevice({ limits });
      // A big clip takes sync first; the next one, filling the room it leaves give or take one byte, waits on the device.
      const [big, waiting] = await addAll(device, ["b".repeat(600), "w".repeat(promoteBytes - meta - oneLetter + 1 + extra)]);

      await device.repository.flush();
      expect((await device.repository.load()).clips.find(clip => clip.id === waiting!.id)?.location).toBe("device");

      await device.repository.remove(big!.id);
      await device.repository.flush();
      expect((await device.repository.load()).clips.find(clip => clip.id === waiting!.id)?.location).toBe(expected);
    }
  });

  it("moves back only as many clips as fit under the move-back share", async () => {
    const limits = { ...DEFAULT_SYNC_LIMITS, quotaBytes: 2_000 };
    const device = createDevice({ limits });
    // A big clip takes sync first, so the next ones wait on the device. Each takes a little over a
    // third of what may be moved back, so once the big one is gone two fit and the third doesn't.
    const [big, a, b, c] = await addAll(device, ["d".repeat(1_500), "a".repeat(560), "b".repeat(560), "c".repeat(560)]);

    await device.repository.flush();
    await device.repository.remove(big!.id);
    await device.repository.flush();

    const { clips } = await device.repository.load();
    const where = (id: string): string | undefined => clips.find(clip => clip.id === id)?.location;

    expect([where(c!.id), where(b!.id), where(a!.id)]).toEqual(["sync", "sync", "device"]);
  });
});

describe("where a new clip goes at once", () => {
  it("goes to sync while the item budget allows, counting the ones not written yet", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, maxItems: SAFETY.reservedItems + 2 } });
    const added = await addAll(device, ["one", "two", "three"]);

    expect(added.map(clip => clip.location)).toEqual(["sync", "sync", "device"]);
  });

  it("goes to sync right up to the byte budget", async () => {
    const limits = { ...DEFAULT_SYNC_LIMITS, quotaBytes: 2_000 };
    const probe = createDevice();
    const [probed] = await addAll(probe, ["x"]);

    await probe.repository.flush();

    const key = `c:${probed!.id}`;
    const letters = limits.quotaBytes * SAFETY.quotaRatio - itemBytes(key, probe.sync.data.get(key)) + 1;
    const [fits] = await addAll(createDevice({ limits }), ["x".repeat(letters)]);
    const [over] = await addAll(createDevice({ limits }), ["x".repeat(letters + 1)]);

    expect([fits!.location, over!.location]).toEqual(["sync", "device"]);
  });

  it("goes to sync exactly as large as one sync item", async () => {
    const probe = createDevice();
    const [probed] = await addAll(probe, ["x"]);

    await probe.repository.flush();

    const key = `c:${probed!.id}`;
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, quotaBytesPerItem: itemBytes(key, probe.sync.data.get(key)) } });
    const added = await addAll(device, ["y", "zz"]);

    expect(added.map(clip => clip.location)).toEqual(["sync", "device"]);
  });

  it("stays on the device without sync", async () => {
    const [clip] = await addAll(createDevice({ noSync: true }), ["here"]);

    expect(clip!.location).toBe("device");
  });
});

describe("status counts", () => {
  it("counts synced clips, device-only clips and the ones kept on the device", async () => {
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, maxItems: SAFETY.reservedItems + 3 } });
    const [kept] = await addAll(device, ["kept", "overflow", "second", "first"]);

    await device.repository.setSynced(kept!.id, false);
    await device.repository.flush();

    const { status } = await device.repository.load();

    expect([status.synced, status.deviceOnly, status.keptOnDevice]).toEqual([2, 2, 1]);
  });
});

describe("flush bookkeeping", () => {
  it("writes nothing on the device when there is nothing to send", async () => {
    const device = createDevice();

    await addAll(device, ["one"]);
    await device.repository.flush();

    const set = vi.spyOn(device.local, "set");
    const remove = vi.spyOn(device.local, "remove");

    await device.repository.flush();

    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("writes the schema version once, and never over another version's", async () => {
    const fresh = createDevice();

    await addAll(fresh, ["one"]);
    await fresh.repository.flush();
    expect(fresh.sync.data.get("meta")).toEqual({ v: 1 });

    const broken = createDevice();

    await broken.sync.set({ meta: "garbage" });
    await addAll(broken, ["one"]);
    await broken.repository.flush();
    expect(broken.sync.data.get("meta")).toEqual({ v: 1 });

    const newer = createDevice();

    await newer.sync.set({ meta: { v: 2 } });
    await addAll(newer, ["one"]);
    await newer.repository.flush();
    expect(newer.sync.data.get("meta")).toEqual({ v: 2 });
  });

  it("counts a write and a removal as two writes against the budget", async () => {
    // One write a minute, with the margin.
    const device = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, writesPerMinute: 2 } });
    const [gone] = await addAll(device, ["gone"]);

    await device.repository.flush();
    device.clock.now += 61_000;

    await device.repository.remove(gone!.id);
    await addAll(device, ["new"]);
    await device.repository.flush();

    expect(device.sync.data.has(`c:${gone!.id}`)).toBe(true);
  });
});

describe("importing clips without an ID", () => {
  it("gives each one a new ID of its own", async () => {
    const device = createDevice();
    const { clips } = parseBackup(JSON.stringify({ app: "clave", version: 1, clips: [{ content: "a" }, { content: "b" }] }));

    await device.repository.importClips(clips, "merge");

    const loaded = (await device.repository.load()).clips;

    expect(loaded).toHaveLength(2);
    expect(loaded.every(clip => ID_PATTERN.test(clip.id))).toBe(true);
  });
});

describe("settings without sync", () => {
  it("keeps a copy on the device only when sync is off", async () => {
    const offline = createDevice({ noSync: true });

    await offline.repository.saveSettings({ theme: "dark" });
    expect((await offline.repository.load()).settings.theme).toBe("dark");
    expect(offline.local.data.has("settings")).toBe(true);

    const online = createDevice();

    await online.repository.saveSettings({ theme: "dark" });
    expect((await online.repository.load()).settings.theme).toBe("dark");
    expect(online.local.data.has("settings")).toBe(false);
  });
});

describe("usage when another device got there first", () => {
  it("frees nothing for a queued delete of a clip already gone from sync", async () => {
    const device = createDevice();
    const [gone] = await addAll(device, ["gone", "kept"]);

    await device.repository.flush();
    await device.repository.remove(gone!.id);
    // Another device removes it from sync before this one flushes.
    device.sync.data.delete(`c:${gone!.id}`);

    const { usage } = (await device.repository.load()).status;

    expect(usage.items).toBe(device.sync.data.size);
    expect(usage.bytes).toBe(areaBytes(Object.fromEntries(device.sync.data)));
  });
});

describe("settings when sync goes away and comes back", () => {
  const PIN = { salt: "s", hash: "h", iterations: 1 };
  const NEW_PIN = { salt: "t", hash: "i", iterations: 1 };

  it("keeps the PIN once sync stops working", async () => {
    const online = createDevice();

    await online.repository.saveSettings({ pin: PIN });
    await online.repository.flush();
    expect(online.local.data.get("settings")).toEqual(online.sync.data.get("settings"));

    // The same device, with sync turned off since.
    const offline = createDevice({ noSync: true, local: online.local });

    expect((await offline.repository.load()).settings.pin).toEqual(PIN);
  });

  it("merges a change made with sync off into what another device synced since, key by key", async () => {
    const online = createDevice();

    await online.repository.saveSettings({ pin: PIN });
    await online.repository.flush();

    const offline = createDevice({ noSync: true, local: online.local });

    await offline.repository.saveSettings({ theme: "dark" });

    // Meanwhile, another device changed the PIN.
    online.sync.data.set("settings", { pin: NEW_PIN });

    await online.repository.flush();
    expect(online.sync.data.get("settings")).toEqual({ pin: NEW_PIN, theme: "dark" });
  });

  it("merges changes made one after another with sync off, on a device that never had synced settings", async () => {
    const online = createDevice();
    const offline = createDevice({ noSync: true, local: online.local });

    await offline.repository.saveSettings({ theme: "dark" });
    await offline.repository.saveSettings({ theme: "light" });
    online.sync.data.set("settings", { pin: NEW_PIN });

    await online.repository.flush();
    expect(online.sync.data.get("settings")).toEqual({ pin: NEW_PIN, theme: "light" });
  });
});

describe("what saving a clip hands back", () => {
  it("says a new clip waits for sync, unless it stays on the device", async () => {
    expect(await createDevice().repository.add(fields("Synced"))).toMatchObject({ location: "sync", pending: true });
    expect(await createDevice({ noSync: true }).repository.add(fields("Local"))).toMatchObject({ location: "device", pending: false });
  });

  it("hands back a twin where it is, with its use", async () => {
    const device = createDevice();
    const kept = await device.repository.add(fields("Kept"));
    const synced = await device.repository.add(fields("Synced"));

    await device.repository.setSynced(kept.id, false);
    await device.repository.markUsed(kept.id);
    await device.repository.flush();

    expect(await device.repository.add(fields("Kept"))).toMatchObject({ id: kept.id, location: "device", pending: false, uses: 1 });
    expect(await device.repository.add(fields("Synced"))).toMatchObject({ id: synced.id, location: "sync", pending: true });
  });

  it("moves only the clips given, and only when their place changes", async () => {
    const device = createDevice();
    const one = await device.repository.add(fields("One"));
    const two = await device.repository.add(fields("Two"));

    await device.repository.reorder(new Map([[one.id, 5]]));
    await device.repository.flush();
    expect(device.sync.data.get(`c:${one.id}`)).toMatchObject({ o: 5 });
    expect(device.sync.data.get(`c:${two.id}`)).not.toHaveProperty("o");

    const set = vi.spyOn(device.local, "set");

    await device.repository.reorder(new Map([[one.id, 5]]));
    expect(set).not.toHaveBeenCalled();
  });
});
