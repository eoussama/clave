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
      setSynced: vi.fn(),
      saveSettings: vi.fn(),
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
