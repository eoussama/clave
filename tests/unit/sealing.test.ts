import type { TDevice } from "./helpers";
import type { TClipRecord } from "~/lib/clips/model";
import type { TVault } from "~/lib/vault";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ClipStore } from "~/lib/clips/clips.svelte";
import { ClipError } from "~/lib/clips/errors";
import { hashPin } from "~/lib/pin";
import { createVault, openText, openVault } from "~/lib/vault";

import { createDevice, fields } from "./helpers";



beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * Reads a clip's stored record, wherever it is.
 *
 * @param device The device.
 * @param id The clip ID.
 * @returns The record.
 */
async function recordOf(device: TDevice, id: string): Promise<TClipRecord> {
  await device.repository.flush();

  return (device.sync.data.get(`c:${id}`) ?? device.local.data.get(`c:${id}`)) as TClipRecord;
}

/**
 * Sets up a device with a vault, as a PIN being set leaves it.
 *
 * @returns The device, the vault and its private key.
 */
async function sealedDevice(): Promise<{ device: TDevice; vault: TVault; key: string }> {
  const device = createDevice();
  const vault = await createVault("1234", 2);

  await device.repository.saveSettings({ pin: await hashPin("1234", 2), vault });

  return { device, vault, key: (await openVault(vault, "1234"))! };
}

describe("sealing sensitive clips in the repository", () => {
  it("keeps sensitive clips in the clear while there is no vault", async () => {
    const device = createDevice();
    const clip = await device.repository.add(fields("Secret", { sensitive: true }));

    expect(clip.sealed).toBeNull();
    expect(await recordOf(device, clip.id)).toEqual(expect.objectContaining({ b: "Secret", s: 1 }));
    expect(await recordOf(device, clip.id)).not.toHaveProperty("e");
  });

  it("seals a sensitive clip as it's saved: nothing of it stored in the clear", async () => {
    const { device, key } = await sealedDevice();
    const secret = await device.repository.add(fields("Secret", { sensitive: true }));
    const open = await device.repository.add(fields("Public"));
    const record = await recordOf(device, secret.id);

    expect(secret.content).toBe("");
    expect(record.b).toBe("");
    expect(JSON.stringify([...device.sync.data.values(), ...device.local.data.values()])).not.toContain("Secret");
    expect(await openText(record.e!, key)).toBe("Secret");
    expect(await recordOf(device, open.id)).toEqual(expect.objectContaining({ b: "Public" }));
  });

  it("keeps the seal through edits of the rest, and seals content changed", async () => {
    const { device, key } = await sealedDevice();
    const clip = await device.repository.add(fields("Secret", { sensitive: true }));
    const sealed = (await recordOf(device, clip.id)).e;

    await device.repository.update(clip.id, { pinned: true });
    expect(await recordOf(device, clip.id)).toEqual(expect.objectContaining({ b: "", e: sealed, p: 1 }));

    await device.repository.update(clip.id, { title: "Named", tags: ["work"] });
    expect(await recordOf(device, clip.id)).toEqual(expect.objectContaining({ b: "", e: sealed, t: "Named", g: ["work"], p: 1 }));

    await device.repository.update(clip.id, { content: "  Changed  " });

    const changed = await recordOf(device, clip.id);

    expect(changed.b).toBe("");
    expect(changed.e).not.toBe(sealed);
    expect(await openText(changed.e!, key)).toBe("  Changed  ");
  });

  it("only makes a sealed clip plain with its content given back", async () => {
    const { device } = await sealedDevice();
    const clip = await device.repository.add(fields("Secret", { sensitive: true }));

    await expect(device.repository.update(clip.id, { sensitive: false })).rejects.toEqual(new ClipError("sealed"));
    await device.repository.update(clip.id, { sensitive: false, content: "Secret" });

    const record = await recordOf(device, clip.id);

    expect(record).toEqual(expect.objectContaining({ b: "Secret" }));
    expect(record).not.toHaveProperty("e");
    expect(record).not.toHaveProperty("s");
  });

  it("seals a clip made sensitive, and one imported as sensitive", async () => {
    const { device, key } = await sealedDevice();
    const clip = await device.repository.add(fields("Plain"));

    await device.repository.update(clip.id, { sensitive: true });
    await device.repository.importClips([{ id: "imported", title: "", content: " Imported ", tags: [], sensitive: true, createdAt: 1, updatedAt: 1, keepOnDevice: false, pinned: false, order: null }, { id: "open", title: "", content: "Open", tags: [], sensitive: false, createdAt: 1, updatedAt: 1, keepOnDevice: false, pinned: false, order: null }], "merge");

    expect(await openText((await recordOf(device, clip.id)).e!, key)).toBe("Plain");
    expect(await openText((await recordOf(device, "imported")).e!, key)).toBe(" Imported ");
    expect(await recordOf(device, "open")).toEqual(expect.objectContaining({ b: "Open" }));
  });

  it("seals every sensitive clip held in the clear at once, keeping its times", async () => {
    const device = createDevice();
    const secret = await device.repository.add(fields("Secret", { sensitive: true }));
    const open = await device.repository.add(fields("Public"));
    const before = await recordOf(device, secret.id);
    const vault = await createVault("1234", 2);

    await device.repository.saveSettings({ vault });
    await device.repository.sealAll();

    const after = await recordOf(device, secret.id);

    expect(after).toEqual(expect.objectContaining({ b: "", c: before.c, u: before.u }));
    expect(await openText(after.e!, (await openVault(vault, "1234"))!)).toBe("Secret");
    expect(await recordOf(device, open.id)).toEqual(expect.objectContaining({ b: "Public" }));

    // Nothing left to seal: nothing written.
    const set = vi.spyOn(device.local, "set");

    await device.repository.sealAll();
    expect(set).not.toHaveBeenCalled();
  });

  it("opens every sealed clip back into the clear, and drops one that can't be opened", async () => {
    const { device, key } = await sealedDevice();
    const kept = await device.repository.add(fields("Secret", { sensitive: true }));
    const lost = await device.repository.add(fields("Other", { sensitive: true }));
    const lostSeal = (await recordOf(device, lost.id)).e;

    await device.repository.unsealAll(async sealed => (sealed === lostSeal ? null : openText(sealed, key)));

    const record = await recordOf(device, kept.id);

    expect(record).toEqual(expect.objectContaining({ b: "Secret", s: 1 }));
    expect(record).not.toHaveProperty("e");
    expect(await recordOf(device, lost.id)).toBeUndefined();
  });

  it("drops the vault with a PIN reset", async () => {
    const { device } = await sealedDevice();

    await device.repository.resetPin();
    expect((await device.repository.load()).settings.vault).toBeNull();
  });

  it("syncs only the sealed content to another device", async () => {
    const { device } = await sealedDevice();
    const two = createDevice({ sync: device.sync });

    await device.repository.add(fields("Secret", { sensitive: true }));
    await device.repository.flush();

    const [clip] = (await two.repository.load()).clips;

    expect(clip).toEqual(expect.objectContaining({ content: "", sensitive: true, sealed: expect.any(String) }));
  });
});

describe("sealing sensitive clips in the store", () => {
  it("seals the sensitive clips once a PIN is set, and shows them only while unlocked", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();

    await store.add(fields("Public"));

    const clip = await store.add(fields("Secret", { sensitive: true }));

    await store.setPin("1234");

    expect(store.settings.vault).not.toBeNull();
    expect((await recordOf(device, clip.id)).b).toBe("");
    expect(store.clips.map(item => item.content).sort()).toEqual(["", "Public"]);

    expect(await store.unlock("0000")).toBe(false);
    expect(store.clips.find(item => item.id === clip.id)?.content).toBe("");

    expect(await store.unlock("1234")).toBe(true);
    expect(store.clips.map(item => item.content).sort()).toEqual(["Public", "Secret"]);
    expect(await device.session.get("vaultKey")).toEqual({ vaultKey: expect.any(String) });

    await store.lock();
    expect(store.clips.find(item => item.id === clip.id)?.content).toBe("");
    expect(await device.session.get("vaultKey")).toEqual({});

    // The unlock running out hides them too.
    await store.unlock("1234");
    await vi.advanceTimersByTimeAsync(15 * 60 * 1_000);
    expect(store.clips.find(item => item.id === clip.id)?.content).toBe("");
  });

  it("keeps the vault through a PIN change: the clips open with the new PIN only", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    await store.add(fields("Secret", { sensitive: true }));
    await store.setPin("1234");

    const publicKey = store.settings.vault?.publicKey;

    expect(await store.setPin("5678", "0000")).toBe(false);
    expect(await store.setPin("5678", "1234")).toBe(true);
    expect(store.settings.vault?.publicKey).toBe(publicKey);

    expect(await store.unlock("1234")).toBe(false);
    expect(await store.unlock("5678")).toBe(true);
    expect(store.clips[0]?.content).toBe("Secret");
  });

  it("opens the sealed clips back into the clear when the PIN is removed", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();

    const clip = await store.add(fields("Secret", { sensitive: true }));

    await store.setPin("1234");
    expect(await store.removePin("0000")).toBe(false);
    expect(await store.removePin("1234")).toBe(true);

    expect(store.settings).toEqual(expect.objectContaining({ pin: null, vault: null }));
    expect(await recordOf(device, clip.id)).toEqual(expect.objectContaining({ b: "Secret", s: 1 }));
    expect(store.clips[0]?.content).toBe("Secret");
  });

  it("gives a PIN set before sealing its vault once it's entered", async () => {
    const device = createDevice();

    await device.repository.saveSettings({ pin: await hashPin("1234", 2) });

    const clip = await device.repository.add(fields("Secret", { sensitive: true }));
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    expect(await store.unlock("0000")).toBe(false);
    expect(store.settings.vault).toBeNull();

    expect(await store.unlock("1234")).toBe(true);
    expect(store.settings.vault).not.toBeNull();
    expect((await recordOf(device, clip.id)).b).toBe("");
    expect(store.clips[0]?.content).toBe("Secret");
  });

  it("keeps the vault made for an old PIN when it's changed right away", async () => {
    const device = createDevice();

    await device.repository.saveSettings({ pin: await hashPin("1234", 2) });
    await device.repository.add(fields("Secret", { sensitive: true }));

    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    expect(await store.setPin("5678", "1234")).toBe(true);
    expect(await store.unlock("5678")).toBe(true);
    expect(store.clips[0]?.content).toBe("Secret");
  });

  it("opens the sealed clips at once in a popup opened while still unlocked", async () => {
    const device = createDevice();
    const first = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await first.start();
    await first.add(fields("Secret", { sensitive: true }));
    await first.setPin("1234");
    await first.unlock("1234");

    const second = new ClipStore(device.repository, { session: device.session, now: () => 1_000, pinIterations: 2 });

    await second.start();
    expect(second.clips[0]?.content).toBe("Secret");

    // Run out meanwhile: the key left behind isn't used.
    const late = new ClipStore(device.repository, { session: device.session, now: () => 16 * 60 * 1_000, pinIterations: 2 });

    await late.start();
    expect(late.clips[0]?.content).toBe("");
  });

  it("makes a sealed clip plain with the content the PIN opened", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();

    const clip = await store.add(fields("Secret", { sensitive: true }));

    await store.setPin("1234");
    await store.unlock("1234");
    await store.update(clip.id, { sensitive: false });

    expect(await recordOf(device, clip.id)).toEqual(expect.objectContaining({ b: "Secret" }));
    expect(store.clips[0]).toEqual(expect.objectContaining({ content: "Secret", sensitive: false, sealed: null }));
  });

  it("leaves a clip sealed for another vault unopened", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    await store.add(fields("Secret", { sensitive: true }));
    await store.setPin("1234");
    // Another vault, from a PIN set elsewhere at the same time, took over.
    await device.repository.saveSettings({ vault: await createVault("1234", 2) });
    await store.refresh();

    expect(await store.unlock("1234")).toBe(true);
    expect(store.clips[0]).toEqual(expect.objectContaining({ content: "", sealed: expect.any(String) }));
  });
});

describe("sealing's edge cases", () => {
  it("normalizes a sealed clip's title and tags as it keeps its seal", async () => {
    const { device } = await sealedDevice();
    const clip = await device.repository.add(fields("Secret", { sensitive: true }));

    await device.repository.update(clip.id, { title: "  Named  ", tags: ["Work", "work"] });
    expect(await recordOf(device, clip.id)).toEqual(expect.objectContaining({ t: "Named", g: ["work"], b: "" }));
  });

  it("seals only what is held in the clear, and opens only what is sealed", async () => {
    const { device, vault, key } = await sealedDevice();
    const sealed = await device.repository.add(fields("Sealed", { sensitive: true }));
    const seal = (await recordOf(device, sealed.id)).e;

    // Held in the clear from before the vault, as a device without it would have saved it.
    await device.sync.set({ "c:plainsecret": { b: "Plain secret", c: 1, u: 1, s: 1 }, "c:public": { b: "Public", c: 1, u: 1 } });
    await device.repository.sealAll();

    expect((await recordOf(device, sealed.id)).e).toBe(seal);
    expect(await openText((await recordOf(device, "plainsecret")).e!, key)).toBe("Plain secret");
    expect(await recordOf(device, "public")).toEqual({ b: "Public", c: 1, u: 1 });

    const open = vi.fn(async (text: string) => openText(text, key));

    await device.sync.set({ "c:public2": { b: "Public 2", c: 2, u: 2 } });
    await device.repository.unsealAll(open);

    expect(open).toHaveBeenCalledTimes(2);
    expect(await recordOf(device, "public2")).toEqual({ b: "Public 2", c: 2, u: 2 });
    expect(vault.publicKey).toEqual(expect.any(String));
  });

  it("forgets the key once locked: a reload keeps sealed clips shut, and plain ones as they are", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    await store.add(fields("Public"));
    await store.add(fields("Secret", { sensitive: true }));
    await store.setPin("1234");
    await store.unlock("1234");
    await store.lock();

    expect(store.clips.map(item => item.content).sort()).toEqual(["", "Public"]);

    await store.refresh();
    expect(store.clips.map(item => item.content).sort()).toEqual(["", "Public"]);
  });

  it("keeps a sealed clip's seal through a title change, and gives back the content of the clip asked", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();

    const first = await store.add(fields("First", { sensitive: true }));
    const second = await store.add(fields("Second", { sensitive: true }));

    await store.setPin("1234");
    await store.unlock("1234");

    const seal = (await recordOf(device, first.id)).e;

    await store.update(first.id, { title: "Named" });
    expect((await recordOf(device, first.id)).e).toBe(seal);

    await store.update(first.id, { sensitive: false });
    expect(await recordOf(device, first.id)).toEqual(expect.objectContaining({ b: "First" }));
    expect(store.clips.find(item => item.id === second.id)?.content).toBe("Second");
  });

  it("says a clip that's gone is gone", async () => {
    const store = new ClipStore(createDevice().repository);

    await store.start();
    await expect(store.update("missing", { sensitive: false })).rejects.toEqual(new ClipError("not-found"));
  });

  it("seals on unlock a sensitive clip another device saved in the clear before it heard of the PIN", async () => {
    const { device, key } = await sealedDevice();

    await device.sync.set({ "c:plainsecret": { b: "Plain secret", c: 1, u: 1, s: 1 } });

    const store = new ClipStore(device.repository, { session: device.session, now: () => 0, pinIterations: 2 });

    await store.start();
    expect(await store.unlock("1234")).toBe(true);

    const record = await recordOf(device, "plainsecret");

    expect(record.b).toBe("");
    expect(await openText(record.e!, key)).toBe("Plain secret");
    expect(store.clips[0]?.content).toBe("Plain secret");
  });
});
