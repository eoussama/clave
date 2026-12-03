import type { TClipRepository } from "~/lib/clips/repository";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ClipStore } from "~/lib/clips/clips.svelte";
import { DEFAULT_SYNC_LIMITS } from "~/lib/clips/limits";

import { createDevice, fields } from "./helpers";



beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("clip store", () => {
  it("loads, adds, updates and removes clips through the repository", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    expect(store.ready).toBe(false);

    const stop = await store.start();

    expect(store.ready).toBe(true);
    expect(store.clips).toEqual([]);

    const clip = await store.add(fields("A"));

    expect(store.clips.map(item => item.content)).toEqual(["A"]);

    await store.update(clip.id, { content: "B" });
    expect(store.clips[0]!.content).toBe("B");

    expect(await store.remove(clip.id)).toMatchObject({ id: clip.id });
    expect(store.clips).toEqual([]);

    stop();
  });

  it("follows changes made elsewhere, and flushes when another device frees sync space", async () => {
    const one = createDevice({ limits: { ...DEFAULT_SYNC_LIMITS, quotaBytes: 150 } });
    const store = new ClipStore(one.repository);
    const stop = await store.start();

    await one.repository.add(fields("x".repeat(60)));
    one.clock.now += 1;
    await one.repository.add(fields("y".repeat(60)));
    await vi.runOnlyPendingTimersAsync();

    expect(store.clips).toHaveLength(2);
    expect(store.status.deviceOnly).toBeGreaterThan(0);

    const flush = vi.spyOn(one.repository, "flush");

    for (const listener of one.listeners) {
      listener({ "c:other": {} }, "sync");
    }

    expect(flush).toHaveBeenCalled();
    stop();
  });

  it("keeps the last good list and reports errors", async () => {
    const repository: TClipRepository = {
      load: vi.fn().mockRejectedValue(new Error("Broken")),
      add: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      removeMany: vi.fn(),
      restore: vi.fn(),
      reorder: vi.fn(),
      markUsed: vi.fn(),
      sealAll: vi.fn(),
      unsealAll: vi.fn(),
      setSynced: vi.fn(),
      saveSettings: vi.fn(),
      resetPin: vi.fn(),
      importClips: vi.fn(),
      flush: vi.fn().mockRejectedValue("Flush failed"),
      subscribe: vi.fn(() => () => {}),
    };
    const store = new ClipStore(repository);

    await store.start();
    expect(store.error?.message).toBe("Broken");

    expect(store.clips).toEqual([]);
  });

  it("syncs on demand, saying so while it runs", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();
    await device.repository.add(fields("Waiting"));
    await store.refresh();
    expect(store.status.pending).toBe(1);

    const syncing = store.sync();

    expect(store.syncing).toBe(true);
    await syncing;
    expect(store.syncing).toBe(false);
    expect(store.status.pending).toBe(0);
  });

  it("keeps a clip on this device or syncs it, and says why it couldn't", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();

    const clip = await store.add(fields("Here"));

    expect(await store.setSynced(clip.id, false)).toBeNull();
    expect(store.clips[0]).toMatchObject({ location: "device", keepOnDevice: true });
    expect(await store.setSynced(clip.id, true)).toBeNull();
    expect(store.clips[0]!.location).toBe("sync");

    const big = await store.add(fields("x".repeat(9_000)));

    expect(await store.setSynced(big.id, true)).toBe("sync-full");
    await expect(store.setSynced("missing", true)).rejects.toMatchObject({ code: "not-found" });

    const local = new ClipStore(createDevice({ noSync: true }).repository);

    await local.start();

    const kept = await local.add(fields("Local"));

    expect(await local.setSynced(kept.id, true)).toBe("sync-unavailable");
  });

  it("reports a failed flush even though the list reloads fine", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    vi.spyOn(device.repository, "flush").mockRejectedValueOnce(new Error("Flush failed"));

    await store.flush();
    expect(store.error?.message).toBe("Flush failed");

    await store.flush();
    expect(store.error).toBeNull();
  });
});

describe("clip store list actions", () => {
  it("deletes clips and puts them back, moves them, notes their use, and picks the order and how long they last", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();

    const a = await store.add(fields("A"));
    const b = await store.add(fields("B"));

    const removed = await store.removeMany([a.id]);

    expect(store.clips.map(clip => clip.content)).toEqual(["B"]);

    await store.restore(removed);
    expect(store.clips.map(clip => clip.id).sort()).toEqual([a.id, b.id].sort());

    await store.reorder(new Map([[a.id, 12]]));
    expect(store.clips.find(clip => clip.id === a.id)!.order).toBe(12);

    await store.markUsed(b.id);
    expect(store.clips.find(clip => clip.id === b.id)!.uses).toBe(1);

    await store.setSort("frequent");
    expect(store.settings.sort).toBe("frequent");

    await store.setExpiry(30, 1);
    expect(store.settings).toMatchObject({ expireDays: 30, expireSensitiveDays: 1 });

    await store.setLanguage("fr");
    expect(store.settings.language).toBe("fr");

    await store.setLanguage(null);
    expect(store.settings.language).toBeNull();
  });
});

describe("clip store details", () => {
  it("starts out empty, synced, locked away from nothing and not syncing", () => {
    const store = new ClipStore(createDevice().repository);

    expect(store.status).toEqual({
      mode: "sync",
      pending: 0,
      synced: 0,
      deviceOnly: 0,
      keptOnDevice: 0,
      usage: { bytes: 0, quotaBytes: DEFAULT_SYNC_LIMITS.quotaBytes, items: 0, maxItems: DEFAULT_SYNC_LIMITS.maxItems, ratio: 0 },
      retryAt: null,
    });
    expect(store.settings).toEqual({ pin: null, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(store.locked).toBe(false);
    expect(store.unlocked).toBe(false);
    expect(store.syncing).toBe(false);
  });

  it("only retries device-only clips when sync changed and some are waiting", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);
    let changed: (area: "sync" | "local") => void = () => {};

    vi.spyOn(device.repository, "subscribe").mockImplementation((listener) => {
      changed = listener;

      return () => {};
    });

    const flush = vi.spyOn(device.repository, "flush");

    await store.start();
    flush.mockClear();

    changed("sync");
    expect(flush).not.toHaveBeenCalled();

    store.status = { ...store.status, deviceOnly: 1, keptOnDevice: 1 };
    changed("sync");
    expect(flush).not.toHaveBeenCalled();

    store.status = { ...store.status, deviceOnly: 1, keptOnDevice: 0 };
    changed("local");
    expect(flush).not.toHaveBeenCalled();

    changed("sync");
    expect(flush).toHaveBeenCalledOnce();
  });

  it("reloads once for changes close together, and stops following them when told", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);
    const unsubscribe = vi.fn();
    let changed: (area: "sync" | "local") => void = () => {};

    vi.spyOn(device.repository, "subscribe").mockImplementation((listener) => {
      changed = listener;

      return unsubscribe;
    });

    const load = vi.spyOn(device.repository, "load");
    const stop = await store.start();

    // The flush that starting kicks off reloads too.
    await vi.runAllTimersAsync();
    load.mockClear();
    changed("local");
    changed("local");
    await vi.runAllTimersAsync();
    expect(load).toHaveBeenCalledOnce();

    load.mockClear();
    changed("local");
    stop();
    await vi.runAllTimersAsync();
    expect(load).not.toHaveBeenCalled();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("hashes the PIN at the cost asked for, and keeps the unlock by its own clock", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 42, pinIterations: 2 });

    await store.start();
    expect(await store.setPin("1234")).toBe(true);
    expect(await store.unlock("1234")).toBe(true);

    expect(store.settings.pin?.iterations).toBe(2);
    expect(await device.session.get("unlockedUntil")).toEqual({ unlockedUntil: 42 + 15 * 60 * 1_000 });

    await store.lock();
    expect(await device.session.get("unlockedUntil")).toEqual({});
  });

  it("removes a PIN that isn't set without asking for one", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();
    expect(await store.removePin("")).toBe(true);
  });
});

describe("the unlock running out", () => {
  it("locks sensitive clips again after 15 minutes, with the popup left open", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    await store.setPin("1234");
    await store.unlock("1234");
    expect(store.locked).toBe(false);

    await vi.advanceTimersByTimeAsync(15 * 60 * 1_000 - 1);
    expect(store.locked).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(store.locked).toBe(true);
  });

  it("keeps only what was left of an unlock from an earlier opening", async () => {
    const device = createDevice();

    await device.session.set({ unlockedUntil: 5_000 });

    const store = new ClipStore(device.repository, { session: device.session, now: () => 1_000 });

    await store.start();
    expect(store.unlocked).toBe(true);

    await vi.advanceTimersByTimeAsync(3_999);
    expect(store.unlocked).toBe(true);

    await vi.advanceTimersByTimeAsync(1);
    expect(store.unlocked).toBe(false);
  });

  it("stops the countdown when the store stops, or locks at once when asked", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });
    const stop = await store.start();

    await store.setPin("1234");
    await store.lock();
    expect(store.unlocked).toBe(false);

    await store.unlock("1234");
    stop();
    await vi.advanceTimersByTimeAsync(15 * 60 * 1_000);
    expect(store.unlocked).toBe(true);
  });
});
