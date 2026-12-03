import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isExpired } from "~/lib/clips/sync-repository";

import { contents, createDevice, fields } from "./helpers";



beforeEach(() => {
  // Keep the repository's own flush timers from firing; tests flush explicitly.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const DAY = 24 * 60 * 60 * 1_000;

describe("saving a clip that's already here", () => {
  it("brings the one here back to the top instead, with the new title and tags it lacked", async () => {
    const device = createDevice();
    const first = await device.repository.add(fields("Same text", { tags: ["work"] }));

    device.clock.now += 1_000;
    await device.repository.add(fields("Other"));
    device.clock.now += 1_000;

    const again = await device.repository.add(fields("Same text", { title: "Named", tags: ["home"] }));
    const { clips } = await device.repository.load();

    expect(again.id).toBe(first.id);
    expect(clips.map(clip => clip.content)).toEqual(["Same text", "Other"]);
    expect(clips[0]).toMatchObject({ title: "Named", tags: ["work", "home"], createdAt: device.clock.now });
  });

  it("keeps a title it had, and its place in the user's order goes back to the top", async () => {
    const device = createDevice();
    const first = await device.repository.add(fields("Same", { title: "Kept" }));

    await device.repository.update(first.id, { order: 99 });
    device.clock.now += 1_000;
    await device.repository.add(fields("Same", { title: "Ignored" }));

    expect((await device.repository.load()).clips[0]).toMatchObject({ title: "Kept", order: null });
  });

  it("saves a sensitive clip, or one like a sensitive clip, as a clip of its own", async () => {
    const device = createDevice();

    await device.repository.add(fields("Secret", { sensitive: true }));
    await device.repository.add(fields("Secret", { sensitive: true }));
    await device.repository.add(fields("Secret"));

    expect(await contents(device)).toHaveLength(3);
  });
});

describe("pinning and moving clips", () => {
  it("pins a clip without counting it as an edit, and it reaches another device", async () => {
    const one = createDevice();
    const two = createDevice({ sync: one.sync });
    const clip = await one.repository.add(fields("Pin me"));

    await one.repository.flush();
    one.clock.now += 5_000;
    await one.repository.update(clip.id, { pinned: true });
    await one.repository.flush();

    const there = (await two.repository.load()).clips[0]!;

    expect(there).toMatchObject({ pinned: true, updatedAt: clip.updatedAt });
    expect(one.sync.data.get(`c:${clip.id}`)).toMatchObject({ p: 1, u: clip.updatedAt });

    // An edit made since on the other device still wins over a pin, as the newer version.
    two.clock.now += 9_000;
    await two.repository.update(clip.id, { content: "Edited there" });
    await two.repository.flush();
    expect((await one.repository.load()).clips[0]).toMatchObject({ content: "Edited there", pinned: true });
  });

  it("counts a change to the text as an edit, even with a pin", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("Text"));

    device.clock.now += 5_000;
    await device.repository.update(clip.id, { pinned: true, content: "Changed" });

    expect((await device.repository.load()).clips[0]!.updatedAt).toBe(device.clock.now);
  });

  it("moves several clips at once, writing only those that change, and not as edits", async () => {
    const device = createDevice();
    const a = await device.repository.add(fields("A"));
    const b = await device.repository.add(fields("B"));

    await device.repository.flush();
    await device.repository.reorder(new Map([[a.id, 5], [b.id, b.order ?? 7]]));

    const { clips, status } = await device.repository.load();

    expect(clips.find(clip => clip.id === a.id)).toMatchObject({ order: 5, updatedAt: a.updatedAt });
    expect(clips.find(clip => clip.id === b.id)!.order).toBe(7);
    expect(status.pending).toBe(2);

    await device.repository.reorder(new Map([[a.id, 5]]));
    expect((await device.repository.load()).status.pending).toBe(2);
  });
});

describe("how clips are used", () => {
  it("counts uses on this device only, never in sync", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("Used"));

    device.clock.now = 50;
    await device.repository.markUsed(clip.id);
    device.clock.now = 80;
    await device.repository.markUsed(clip.id);

    expect((await device.repository.load()).clips[0]).toMatchObject({ usedAt: 80, uses: 2 });
    expect(device.local.data.get("usage")).toEqual({ [clip.id]: { at: 80, count: 2 } });
    expect(device.sync.data.has("usage")).toBe(false);
  });

  it("ignores malformed use records", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("Used"));

    await device.local.set({ usage: { [clip.id]: { at: "soon", count: 1 }, other: { at: 1, count: 1.5 }, bad: 3 } });
    expect((await device.repository.load()).clips[0]).toMatchObject({ usedAt: null, uses: 0 });

    await device.local.set({ usage: "nonsense" });
    expect((await device.repository.load()).clips[0]!.uses).toBe(0);
  });
});

describe("deleting with an undo", () => {
  it("deletes several clips at once, and puts them back as they were", async () => {
    const device = createDevice();
    const kept = await device.repository.add(fields("Kept here"));

    await device.repository.setSynced(kept.id, false);

    const pinned = await device.repository.add(fields("Pinned"));

    await device.repository.update(pinned.id, { pinned: true, order: 3 });
    await device.repository.add(fields("Stays"));
    await device.repository.flush();

    const before = (await device.repository.load()).clips;
    const removed = await device.repository.removeMany([kept.id, pinned.id, "gone"]);

    expect(removed.map(clip => clip.id).sort()).toEqual([kept.id, pinned.id].sort());
    expect(await contents(device)).toEqual(["Stays"]);

    await device.repository.restore(removed);
    await device.repository.flush();

    const after = (await device.repository.load()).clips;

    expect(after.map(({ id, createdAt, updatedAt, pinned: isPinned, order, keepOnDevice }) => ({ id, createdAt, updatedAt, isPinned, order, keepOnDevice })))
      .toEqual(before.map(({ id, createdAt, updatedAt, pinned: isPinned, order, keepOnDevice }) => ({ id, createdAt, updatedAt, isPinned, order, keepOnDevice })));
    expect(device.sync.data.has(`c:${kept.id}`)).toBe(false);
    expect(device.sync.data.has(`c:${pinned.id}`)).toBe(true);
  });

  it("leaves a clip alone that is back already", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("Here"));

    await device.repository.restore([{ ...clip, content: "Older" }]);

    expect(await contents(device)).toEqual(["Here"]);
  });
});

describe("how long clips are kept", () => {
  const record = { b: "x", c: 0, u: 0 };
  const never = { expireDays: null, expireSensitiveDays: null };

  it("keeps clips for good unless told otherwise", () => {
    expect(isExpired(record, never, 1_000 * DAY)).toBe(false);
  });

  it("lets clips go once their days are over, counting from their last change", () => {
    const week = { expireDays: 7, expireSensitiveDays: null };

    expect(isExpired(record, week, 7 * DAY)).toBe(false);
    expect(isExpired(record, week, 7 * DAY + 1)).toBe(true);
    expect(isExpired({ ...record, u: 5 * DAY }, week, 8 * DAY)).toBe(false);
    expect(isExpired({ ...record, c: 5 * DAY }, week, 8 * DAY)).toBe(false);
  });

  it("lets sensitive clips go after their own days, or the others' when they have none", () => {
    expect(isExpired({ ...record, s: 1 }, { expireDays: 30, expireSensitiveDays: 1 }, 2 * DAY)).toBe(true);
    expect(isExpired({ ...record, s: 1 }, { expireDays: null, expireSensitiveDays: 1 }, 2 * DAY)).toBe(true);
    expect(isExpired({ ...record, s: 1 }, { expireDays: 1, expireSensitiveDays: null }, 2 * DAY)).toBe(true);
    expect(isExpired(record, { expireDays: null, expireSensitiveDays: 1 }, 2 * DAY)).toBe(false);
  });

  it("keeps pinned clips for good", () => {
    expect(isExpired({ ...record, p: 1 }, { expireDays: 1, expireSensitiveDays: 1 }, 100 * DAY)).toBe(false);
  });

  it("hides clips past their time at once, and deletes them at the next flush, everywhere", async () => {
    const device = createDevice();
    const old = await device.repository.add(fields("Old"));
    const pinned = await device.repository.add(fields("Pinned"));

    await device.repository.update(pinned.id, { pinned: true });
    await device.repository.flush();
    device.clock.now += 2 * DAY;
    await device.repository.add(fields("New"));
    await device.repository.saveSettings({ expireDays: 1 });

    // In the order stored (newest first); the list puts the pinned one first.
    expect(await contents(device)).toEqual(["New", "Pinned"]);

    await device.repository.flush();
    expect(device.sync.data.has(`c:${old.id}`)).toBe(false);
    expect(device.sync.data.has(`c:${pinned.id}`)).toBe(true);
  });
});
