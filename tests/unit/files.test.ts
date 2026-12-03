import type { TFileStore } from "~/lib/clips/files";
import type { TClipFile } from "~/lib/clips/model";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatSize } from "~/lib/bytes";
import { copyImage } from "~/lib/clipboard";
import { toBackup } from "~/lib/clips/backup";
import { ClipStore } from "~/lib/clips/clips.svelte";
import { ClipError } from "~/lib/clips/errors";
import { FILE_GRACE_MS } from "~/lib/clips/files";
import { clipKey, decodeClip, encodeClip, isClipRecord, isFileRecord, isImageClip } from "~/lib/clips/model";
import { pasteChoices } from "~/lib/paste-menu";

import { createDevice, fields } from "./helpers";



const PICTURE: TClipFile = { name: "image.png", type: "image/png", size: 151, width: 40, height: 30, thumb: "data:image/webp;base64,AAAA" };
const NOTES: TClipFile = { name: "notes.txt", type: "", size: 1200, width: null, height: null, thumb: null };

/**
 * A file store kept in memory, that remembers what it was asked.
 *
 * @returns The store, and its files.
 */
function memoryFiles(): TFileStore & { files: Map<string, Blob>; pruned: Array<[ReadonlySet<string>, number]> } {
  const files = new Map<string, Blob>();
  const pruned: Array<[ReadonlySet<string>, number]> = [];

  return {
    files,
    pruned,
    put: async (id, blob) => void files.set(id, blob),
    get: async id => files.get(id) ?? null,
    prune: async (keep, before) => {
      pruned.push([keep, before]);

      return 0;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a file's record", () => {
  it("keeps what's known of the file, and leaves out what isn't", () => {
    const record = encodeClip({ ...fields("image.png"), file: PICTURE, createdAt: 1, updatedAt: 2 });

    expect(record.f).toEqual({ n: "image.png", m: "image/png", z: 151, w: 40, h: 30, i: "data:image/webp;base64,AAAA" });
    expect(encodeClip({ ...fields("notes.txt"), file: NOTES, createdAt: 1, updatedAt: 2 }).f).toEqual({ n: "notes.txt", z: 1200 });
    // A size in pixels only goes in whole.
    expect(encodeClip({ ...fields("a.png"), file: { ...PICTURE, height: null }, createdAt: 1, updatedAt: 2 }).f).toEqual({ n: "image.png", m: "image/png", z: 151, i: PICTURE.thumb });
    expect(encodeClip({ ...fields("a.png"), file: { ...PICTURE, width: null }, createdAt: 1, updatedAt: 2 }).f).not.toHaveProperty("w");
    expect(encodeClip({ ...fields("Text"), file: null, createdAt: 1, updatedAt: 2 }).f).toBeUndefined();
    expect(encodeClip({ ...fields("Text"), createdAt: 1, updatedAt: 2 }).f).toBeUndefined();

    expect(decodeClip("a", record, "device").file).toEqual(PICTURE);
    expect(decodeClip("b", encodeClip({ ...fields("notes.txt"), file: NOTES, createdAt: 1, updatedAt: 2 }), "device").file).toEqual(NOTES);
    expect(decodeClip("c", { b: "Text", c: 1, u: 2 }, "sync").file).toBeNull();
    // A file's record isn't kept as an unknown field.
    expect(decodeClip("a", record, "device").extra).toEqual({});
  });

  it("checks a stored file record", () => {
    expect(isFileRecord({ n: "a", z: 0 })).toBe(true);
    expect(isFileRecord({ n: "a", z: 5, m: "image/png", w: 1, h: 2, i: "data:" })).toBe(true);
    expect(isFileRecord({ n: 1, z: 5 })).toBe(false);
    expect(isFileRecord({ n: "a", z: -1 })).toBe(false);
    expect(isFileRecord({ n: "a", z: 1.5 })).toBe(false);
    expect(isFileRecord({ n: "a", z: 5, m: 2 })).toBe(false);
    expect(isFileRecord({ n: "a", z: 5, w: 0 })).toBe(false);
    expect(isFileRecord({ n: "a", z: 5, h: 1.5 })).toBe(false);
    expect(isFileRecord({ n: "a", z: 5, i: 3 })).toBe(false);
    expect(isFileRecord(null)).toBe(false);
    expect(isClipRecord({ b: "a", c: 1, u: 2, f: { n: "a", z: 1 } })).toBe(true);
    expect(isClipRecord({ b: "a", c: 1, u: 2, f: { n: "a" } })).toBe(false);
  });

  it("tells a picture from another file", () => {
    expect(isImageClip({ file: PICTURE })).toBe(true);
    expect(isImageClip({ file: NOTES })).toBe(false);
    expect(isImageClip({ file: null })).toBe(false);
  });
});

describe("files in the repository", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  it("keeps a file on the device, never sensitive, and never taken for another with its name", async () => {
    const device = createDevice();
    const first = await device.repository.add({ ...fields("image.png", { sensitive: true }), file: PICTURE }, "picture1");
    const second = await device.repository.add({ ...fields("image.png"), file: PICTURE });

    expect(first).toMatchObject({ id: "picture1", location: "device", keepOnDevice: true, sensitive: false, file: PICTURE });
    expect(second.id).not.toBe(first.id);
    expect(device.local.data.get(clipKey("picture1"))).toMatchObject({ b: "image.png", k: 1, f: { n: "image.png" } });

    await device.repository.flush();
    expect([...device.sync.data.keys()].filter(key => key.startsWith("c:"))).toEqual([]);

    // Text with a file's name isn't merged into it either.
    const text = await device.repository.add(fields("image.png"));

    expect(text.id).not.toBe(first.id);
    expect((await device.repository.load()).clips).toHaveLength(3);
  });

  it("refuses to sync a file, and keeps it through an edit and an undone delete", async () => {
    const device = createDevice();
    const clip = await device.repository.add({ ...fields("image.png"), file: PICTURE }, "picture1");

    await expect(device.repository.setSynced(clip.id, true)).rejects.toEqual(new ClipError("file"));

    await device.repository.update(clip.id, { title: "Screenshot", sensitive: true });
    expect((await device.repository.load()).clips[0]).toMatchObject({ title: "Screenshot", sensitive: false, file: PICTURE, location: "device" });

    const removed = await device.repository.removeMany([clip.id]);

    await device.repository.restore(removed);
    expect((await device.repository.load()).clips[0]).toMatchObject({ id: "picture1", file: PICTURE, location: "device", keepOnDevice: true });
  });

  it("leaves files out of backups and out of the paste menu", async () => {
    const device = createDevice();

    await device.repository.add(fields("Hello"));
    await device.repository.add({ ...fields("image.png"), file: PICTURE });

    const { clips } = await device.repository.load();

    expect(toBackup(clips, { theme: "system" }, new Date(0)).clips.map(clip => clip.content)).toEqual(["Hello"]);
    expect(pasteChoices(clips).map(choice => choice.title)).toEqual(["Hello"]);
  });
});

describe("files in the store", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  it("keeps a file's bytes first, then its clip, tagged with what it is", async () => {
    const device = createDevice();
    const files = memoryFiles();
    const store = new ClipStore(device.repository, { files, now: () => 5 * FILE_GRACE_MS });
    const stop = await store.start();
    const blob = new Blob(["png"], { type: "image/png" });
    const picture = await store.addFile(PICTURE, blob);
    const notes = await store.addFile(NOTES, new Blob(["notes"]));

    expect(picture).toMatchObject({ title: "", content: "image.png", tags: ["image"], sensitive: false, file: PICTURE, location: "device" });
    expect(notes.tags).toEqual(["file"]);
    expect(files.files.get(picture.id)).toBe(blob);
    expect(await store.fileOf(picture.id)).toBe(blob);
    expect(await store.fileOf("gone")).toBeNull();
    expect(store.clips.map(clip => clip.id).sort()).toEqual([notes.id, picture.id].sort());

    // Started, it prunes the files of clips gone a while; asked again, with the clips there now.
    expect(files.pruned[0]![1]).toBe(4 * FILE_GRACE_MS);
    await store.pruneFiles();
    expect([...files.pruned[1]![0]].sort()).toEqual([notes.id, picture.id].sort());
    stop();
  });

  it("starts all the same when the files of clips gone can't be pruned", async () => {
    const files = { ...memoryFiles(), prune: vi.fn(async () => Promise.reject(new Error("Blocked"))) };
    const store = new ClipStore(createDevice().repository, { files });
    const stop = await store.start();

    expect(store.ready).toBe(true);
    expect(files.prune).toHaveBeenCalledTimes(1);
    stop();
  });

  it("refuses files without a place to keep them, and reads none", async () => {
    const store = new ClipStore(createDevice().repository);

    await expect(store.addFile(PICTURE, new Blob())).rejects.toEqual(new ClipError("file"));
    expect(await store.fileOf("any")).toBeNull();
    expect(await store.pruneFiles()).toBe(0);
  });
});

describe("a file's size", () => {
  it("says it in bytes, kilobytes, megabytes or gigabytes", () => {
    expect(formatSize(0, "en")).toBe("0 byte");
    expect(formatSize(840, "en")).toBe("840 byte");
    expect(formatSize(999, "en")).toBe("999 byte");
    expect(formatSize(1000, "en")).toBe("1 kB");
    expect(formatSize(1200, "en")).toBe("1 kB");
    expect(formatSize(999_999, "en")).toBe("1,000 kB");
    expect(formatSize(1_450_000, "en")).toBe("1.5 MB");
    expect(formatSize(3_000_000_000_000, "en")).toBe("3,000 GB");
    expect(formatSize(-5, "en")).toBe("0 byte");
    // French sets the unit apart with a narrow no-break space.
    expect(formatSize(1_450_000, "fr")).toBe("1,5 Mo");
  });
});

describe("pictures on the clipboard", () => {
  it("puts a PNG there as it is, and redraws another picture as one", async () => {
    const write = vi.fn(async () => {});
    const made: Array<Record<string, Blob | Promise<Blob>>> = [];
    const Item = class {
      constructor(items: Record<string, Blob | Promise<Blob>>) {
        made.push(items);
      }
    } as unknown as typeof ClipboardItem;
    const png = new Blob(["png"], { type: "image/png" });
    const jpeg = new Blob(["jpeg"], { type: "image/jpeg" });
    const redrawn = new Blob(["redrawn"], { type: "image/png" });
    const toPng = vi.fn(async () => redrawn);

    expect(await copyImage(png, toPng, { write }, Item)).toBe(true);
    expect(await made[0]!["image/png"]).toBe(png);
    expect(toPng).not.toHaveBeenCalled();

    expect(await copyImage(jpeg, toPng, { write }, Item)).toBe(true);
    expect(await made[1]!["image/png"]).toBe(redrawn);
    expect(toPng).toHaveBeenCalledExactlyOnceWith(jpeg);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("says when it couldn't, or where there's no clipboard for pictures", async () => {
    const Item = class {} as unknown as typeof ClipboardItem;

    expect(await copyImage(new Blob(), vi.fn(), { write: vi.fn(async () => Promise.reject(new Error("Denied"))) }, Item)).toBe(false);

    // A browser with no clipboard, or no way to put pictures on it.
    vi.stubGlobal("navigator", {});
    expect(await copyImage(new Blob(), vi.fn(), undefined, Item)).toBe(false);
    vi.stubGlobal("ClipboardItem", undefined);
    expect(await copyImage(new Blob(), vi.fn(), { write: vi.fn() }, undefined)).toBe(false);
  });

  it("gives up in a page with no navigator at all", async () => {
    vi.stubGlobal("navigator", undefined);
    expect(await copyImage(new Blob([], { type: "image/png" }), vi.fn(), undefined, class {} as unknown as typeof ClipboardItem)).toBe(false);
  });

  it("uses the browser's clipboard by default", async () => {
    const write = vi.fn(async () => {});

    vi.stubGlobal("navigator", { clipboard: { write } });
    vi.stubGlobal("ClipboardItem", class {});
    expect(await copyImage(new Blob([], { type: "image/png" }), vi.fn())).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
  });
});
