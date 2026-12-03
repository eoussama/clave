import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ClipStore } from "~/lib/clips/clips.svelte";

import { createDevice, fields, memoryArea } from "./helpers";



beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const pin = { salt: "c2FsdA==", hash: "aGFzaA==", iterations: 10 };

describe("synced settings", () => {
  it("saves settings, queued like clips, then synced", async () => {
    const device = createDevice();

    await device.repository.saveSettings({ pin });

    let snapshot = await device.repository.load();

    expect(snapshot.settings).toEqual({ pin, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(snapshot.status.pending).toBe(1);
    expect(snapshot.status.usage.items).toBe(1);

    await device.repository.flush();
    snapshot = await device.repository.load();

    expect(device.sync.data.get("settings")).toEqual({ pin });
    expect(snapshot.status.pending).toBe(0);
  });

  it("merges settings changed on two devices", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });

    await one.sync.set({ settings: { pin: null, theme: "light" } });

    await one.repository.saveSettings({ pin });
    // Meanwhile, a newer version on another device changed a setting this one doesn't know.
    await two.sync.set({ settings: { pin: null, theme: "dark" } });

    await one.repository.flush();

    expect(one.sync.data.get("settings")).toEqual({ pin, theme: "dark" });
  });

  it("changes settings again on top of a change that is still queued", async () => {
    const device = createDevice();

    await device.repository.saveSettings({ pin });
    await device.repository.saveSettings({ pin: null });
    await device.repository.flush();

    expect(device.sync.data.get("settings")).toEqual({ pin: null });
  });

  it("keeps settings on the device without sync, and sends them once sync is back", async () => {
    const device = createDevice({ noSync: true });

    await device.repository.saveSettings({ pin });
    await device.repository.saveSettings({ pin: null });
    await device.repository.flush();

    expect(device.local.data.get("settings")).toEqual({ pin: null });
    expect((await device.repository.load()).settings).toEqual({ pin: null, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(device.local.data.get("outbox")).toMatchObject({ "@settings": { op: "doc", value: { pin: null } } });
  });

  it("keeps queued settings when a sync write says sync is unavailable", async () => {
    const device = createDevice();

    await device.repository.saveSettings({ pin });
    vi.spyOn(device.sync, "set").mockRejectedValueOnce(new Error("Sync is not enabled"));
    await device.repository.flush();

    expect(device.local.data.get("settings")).toEqual({ pin });
    expect(device.local.data.get("outbox")).toMatchObject({ "@settings": { op: "doc" } });
  });

  it("reads settings saved on another device, and tells subscribers", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });
    const listener = vi.fn();

    two.repository.subscribe(listener);
    await one.repository.saveSettings({ pin });
    await one.repository.flush();

    for (const changed of two.listeners) {
      changed({ settings: {} }, "sync");
    }

    expect((await two.repository.load()).settings).toEqual({ pin, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(listener).toHaveBeenCalledWith("sync");
  });

  it("ignores a malformed queued settings entry", async () => {
    const device = createDevice();

    await device.local.set({ outbox: { "@settings": { op: "doc" } } });

    expect((await device.repository.load()).status.pending).toBe(0);
  });
});

describe("store pin", () => {
  it("sets, checks, changes and removes the PIN", async () => {
    const device = createDevice();
    const session = memoryArea("session");
    const store = new ClipStore(device.repository, { session, now: () => 5, pinIterations: 1_000 });

    await store.start();
    expect(store.locked).toBe(false);
    expect(await store.unlock("anything")).toBe(true);

    // Set, the PIN locks sensitive clips at once, as the settings say.
    expect(await store.setPin("1234")).toBe(true);
    expect(store.settings.pin).not.toBeNull();
    expect(store.locked).toBe(true);
    expect(await session.get("unlockedUntil")).toEqual({});

    expect(await store.unlock("1234")).toBe(true);
    await store.lock();
    expect(store.locked).toBe(true);
    expect(await store.unlock("0000")).toBe(false);
    expect(await store.unlock("1234")).toBe(true);
    expect(store.locked).toBe(false);

    expect(await store.setPin("5678", "0000")).toBe(false);
    expect(await store.setPin("5678", "1234")).toBe(true);

    expect(await store.removePin("1234")).toBe(false);
    expect(await store.removePin("5678")).toBe(true);
    expect(store.settings.pin).toBeNull();
  });

  it("remembers an unlock between openings of the popup", async () => {
    const device = createDevice();
    const session = memoryArea("session");
    const first = new ClipStore(device.repository, { session, now: () => 5, pinIterations: 1_000 });

    await first.start();
    await first.setPin("1234");
    await first.unlock("1234");

    const second = new ClipStore(device.repository, { session, now: () => 10, pinIterations: 1_000 });

    await second.start();
    expect(second.locked).toBe(false);
  });

  it("resets a forgotten PIN, deleting the sensitive clips with it", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { pinIterations: 1_000 });

    await store.start();
    await store.add(fields("Secret", { sensitive: true }));
    device.clock.now += 1;
    await store.add(fields("Public"));
    await store.setPin("1234");
    await store.lock();

    await store.resetPin();

    expect(store.settings.pin).toBeNull();
    expect(store.locked).toBe(false);
    expect(store.clips.map(clip => clip.content)).toEqual(["Public"]);
  });

  it("works without a session area, unlocking only while open, with the full PIN cost", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();
    await store.setPin("1234");
    await store.lock();
    expect(await store.unlock("1234")).toBe(true);
    expect(await store.removePin("1234")).toBe(true);
  }, 20_000);

  it("saves the scheme picked, for every device", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();
    await store.setTheme("light");

    expect(store.settings.theme).toBe("light");
    expect((await device.repository.load()).settings.theme).toBe("light");
  });
});
