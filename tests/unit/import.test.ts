import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hashTags, MAX_BACKUP_CLIPS, MAX_BACKUP_SIZE, parseBackup, toBackup } from "~/lib/clips/backup";
import { ClipStore } from "~/lib/clips/clips.svelte";

import { contents, createDevice, fields } from "./helpers";



beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const clip = (id: string, content: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({ id, title: "", content, tags: [], sensitive: false, createdAt: 10, updatedAt: 10, keepOnDevice: false, ...extra });
const clave = (clips: Array<unknown>): string => JSON.stringify({ app: "clave", version: 1, clips });

describe("reading backups", () => {
  it("reads back a Clave backup as it was written", () => {
    const original = { ...fields("Body", { title: "Title", tags: ["work"], sensitive: true }), id: "abc", createdAt: 5, updatedAt: 9, location: "sync" as const, keepOnDevice: true, pending: false, pinned: false, order: null, usedAt: null, uses: 0, sealed: null, file: null, extra: {} };
    const preview = parseBackup(JSON.stringify(toBackup([original], { theme: "dark" }, new Date())));

    expect(preview).toEqual({
      source: "clave",
      clips: [{ id: "abc", title: "Title", content: "Body", tags: ["work"], sensitive: true, createdAt: 5, updatedAt: 9, keepOnDevice: true, pinned: false, order: null }],
      skipped: 0,
    });
  });

  it("reads Swift TODO to-dos as clips, their hashtags as tags", () => {
    const preview = parseBackup(JSON.stringify({
      app: "swift-todo",
      version: 1,
      todos: [
        { id: "todo1", text: "Call Sam #work #urgent", hidden: false, createdAt: 3, updatedAt: 4 },
        { id: "todo2", text: "PIN is 1234", hidden: true, createdAt: 1, updatedAt: 1, keepOnDevice: true, pinned: false, order: null },
        { id: "todo3", text: "  " },
      ],
    }), 99);

    expect(preview.source).toBe("swift-todo");
    expect(preview.skipped).toBe(1);
    expect(preview.clips).toEqual([
      { id: "todo1", title: "", content: "Call Sam #work #urgent", tags: ["work", "urgent"], sensitive: false, createdAt: 3, updatedAt: 4, keepOnDevice: false, pinned: false, order: null },
      { id: "todo2", title: "", content: "PIN is 1234", tags: [], sensitive: true, createdAt: 1, updatedAt: 1, keepOnDevice: true, pinned: false, order: null },
    ]);
  });

  it("drops malformed entries and repeats, and cleans up what is kept", () => {
    const preview = parseBackup(clave([
      clip("ok", "Fine", { title: "  A\\n title ", tags: ["B", "b", 3] }),
      clip("ok", "Repeat"),
      clip("Bad ID!", "Gets a new ID later", { createdAt: "yesterday", updatedAt: -1 }),
      { content: 42 },
      "nonsense",
      clip("blank", "   "),
    ]), 77);

    expect(preview.skipped).toBe(4);
    expect(preview.clips).toEqual([
      { id: "ok", title: "A\\n title", content: "Fine", tags: ["b"], sensitive: false, createdAt: 10, updatedAt: 10, keepOnDevice: false, pinned: false, order: null },
      { id: "", title: "", content: "Gets a new ID later", tags: [], sensitive: false, createdAt: 77, updatedAt: 77, keepOnDevice: false, pinned: false, order: null },
    ]);
  });

  it("fills in what an entry leaves out, in both formats", () => {
    const fromClave = parseBackup(clave([{ id: "lean", content: "Only content" }]), 5);

    expect(fromClave.clips).toEqual([{ id: "lean", title: "", content: "Only content", tags: [], sensitive: false, createdAt: 5, updatedAt: 5, keepOnDevice: false, pinned: false, order: null }]);

    const fromSwiftTodo = parseBackup(JSON.stringify({ app: "swift-todo", version: 1, todos: [{ id: "Not valid", text: "Kept" }, null, { text: 3 }] }), 5);

    expect(fromSwiftTodo.clips).toEqual([{ id: "", title: "", content: "Kept", tags: [], sensitive: false, createdAt: 5, updatedAt: 5, keepOnDevice: false, pinned: false, order: null }]);
    expect(fromSwiftTodo.skipped).toBe(2);
  });

  it("reads whether a clip was pinned and where it was moved, and nothing malformed", () => {
    const { clips } = parseBackup(clave([
      { id: "kept", content: "Pinned", pinned: true, order: -2.5 },
      { id: "odd", content: "Odd", pinned: "yes", order: Number.NaN },
      { id: "text", content: "Text order", order: "3" },
    ]));

    expect(clips.map(({ pinned, order }) => ({ pinned, order }))).toEqual([{ pinned: true, order: -2.5 }, { pinned: false, order: null }, { pinned: false, order: null }]);
  });

  it("never lets an edit time come before the save time", () => {
    expect(parseBackup(clave([clip("a", "x", { createdAt: 50, updatedAt: 20 })])).clips[0]!.updatedAt).toBe(50);
  });

  it("refuses files that aren't backups, or are too large", () => {
    expect(() => parseBackup("not json")).toThrow("invalid-backup");
    expect(() => parseBackup("[]")).toThrow("invalid-backup");
    expect(() => parseBackup(JSON.stringify({ app: "clave", clips: [] }))).toThrow("invalid-backup");
    expect(() => parseBackup(JSON.stringify({ app: "other", version: 1, clips: [] }))).toThrow("invalid-backup");
    expect(() => parseBackup(JSON.stringify({ app: "swift-todo", version: 1, clips: [] }))).toThrow("invalid-backup");
    expect(() => parseBackup(" ".repeat(MAX_BACKUP_SIZE + 1))).toThrow("invalid-backup");
  });

  it("reads at most so many clips", () => {
    const many = Array.from({ length: MAX_BACKUP_CLIPS + 5 }, (_, i) => clip(`c${i}`, "x"));

    expect(parseBackup(clave(many)).clips).toHaveLength(MAX_BACKUP_CLIPS);
  });

  it("finds hashtags, not hashes inside words", () => {
    expect(hashTags("#one two#three #four-5 #ünï")).toEqual(["one", "four-5", "ünï"]);
  });
});

describe("importing", () => {
  it("adds the clips that aren't here yet when merging", async () => {
    const device = createDevice();
    const kept = await device.repository.add(fields("Here"));
    const result = await device.repository.importClips([
      { ...fields("Same ID"), id: kept.id, createdAt: 1, updatedAt: 1, keepOnDevice: false, pinned: false, order: null },
      { ...fields("New"), id: "newone", createdAt: 2, updatedAt: 2, keepOnDevice: false, pinned: false, order: null },
      { ...fields("No ID"), id: "", createdAt: 3, updatedAt: 3, keepOnDevice: false, pinned: false, order: null },
    ], "merge");

    expect(result).toEqual({ added: 2, skipped: 1, removed: 0 });
    expect(await contents(device)).toEqual(["Here", "No ID", "New"]);
  });

  it("deletes the current clips first when replacing, and never reuses their IDs", async () => {
    const device = createDevice();
    const old = await device.repository.add(fields("Old"));

    await device.repository.flush();

    const result = await device.repository.importClips([
      { ...fields("Takes the old ID"), id: old.id, createdAt: 1, updatedAt: 1, keepOnDevice: false, pinned: false, order: null },
      { ...fields("Twice"), id: "twice", createdAt: 2, updatedAt: 2, keepOnDevice: false, pinned: false, order: null },
      { ...fields("Twice again"), id: "twice", createdAt: 3, updatedAt: 3, keepOnDevice: false, pinned: false, order: null },
    ], "replace");

    expect(result).toEqual({ added: 3, skipped: 0, removed: 1 });

    const { clips } = await device.repository.load();

    expect(clips.map(item => item.content)).toEqual(["Twice again", "Twice", "Takes the old ID"]);
    expect(new Set(clips.map(item => item.id)).size).toBe(3);
    expect(clips.some(item => item.id === old.id)).toBe(false);

    await device.repository.flush();
    expect(device.sync.data.has(`c:${old.id}`)).toBe(false);
  });

  it("keeps on the device the clips kept there, too large to sync, or when sync is off", async () => {
    const device = createDevice();

    await device.repository.importClips([
      { ...fields("Kept"), id: "kept", createdAt: 1, updatedAt: 1, keepOnDevice: true, pinned: false, order: null },
      { ...fields("x".repeat(9_000)), id: "large", createdAt: 2, updatedAt: 2, keepOnDevice: false, pinned: false, order: null },
      { ...fields("Small"), id: "small", createdAt: 3, updatedAt: 3, keepOnDevice: false, pinned: false, order: null },
    ], "merge");

    const { clips } = await device.repository.load();

    expect(clips.map(item => [item.id, item.location])).toEqual([["small", "sync"], ["large", "device"], ["kept", "device"]]);

    const local = createDevice({ noSync: true });

    await local.repository.importClips([{ ...fields("Local"), id: "a", createdAt: 1, updatedAt: 1, keepOnDevice: false, pinned: false, order: null }], "merge");
    expect((await local.repository.load()).clips[0]!.location).toBe("device");
  });

  it("shows clips imported elsewhere, such as from the import page, in a running store", async () => {
    const device = createDevice();
    const store = new ClipStore(device.repository);

    await store.start();
    expect(await device.repository.importClips([{ ...fields("Imported"), id: "a", createdAt: 1, updatedAt: 1, keepOnDevice: false, pinned: false, order: null }], "merge")).toEqual({ added: 1, skipped: 0, removed: 0 });
    await vi.runAllTimersAsync();
    expect(store.clips.map(item => item.content)).toEqual(["Imported"]);
  });
});

describe("backup edge cases", () => {
  it("takes only positive times, else the time of the import", () => {
    const parsed = parseBackup(clave([
      { content: "a", createdAt: -5 },
      { content: "b", createdAt: 0 },
      { content: "c", createdAt: "x" },
      { content: "d", createdAt: 7 },
    ]), 1_000);

    expect(parsed.clips.map(clip => clip.createdAt)).toEqual([1_000, 1_000, 1_000, 7]);
  });

  it("only keeps IDs that are text", () => {
    expect(parseBackup(clave([{ id: 123, content: "a" }])).clips[0]?.id).toBe("");
    expect(parseBackup(JSON.stringify({ app: "swift-todo", version: 1, todos: [{ id: 123, text: "a" }] })).clips[0]?.id).toBe("");
  });

  it("keeps every clip without a usable ID, rather than taking them for one another", () => {
    expect(parseBackup(clave([{ id: "NOT VALID", content: "a" }, { id: "ALSO BAD", content: "b" }])).clips).toHaveLength(2);
  });

  it("takes a backup right up to the size limit", () => {
    const backup = clave([{ content: "a" }]);

    expect(parseBackup(backup.padEnd(MAX_BACKUP_SIZE, " ")).clips).toHaveLength(1);
    expect(() => parseBackup(backup.padEnd(MAX_BACKUP_SIZE + 1, " "))).toThrow("invalid-backup");
  });

  it("needs the to-dos of a Swift TODO backup, from Swift TODO", () => {
    expect(() => parseBackup(JSON.stringify({ app: "other", version: 1, todos: [] }))).toThrow("invalid-backup");
    expect(() => parseBackup(JSON.stringify({ app: "swift-todo", version: 1 }))).toThrow("invalid-backup");
  });
});

describe("backups from a newer Clave", () => {
  it("refuses them rather than misreading them, and takes this version's", () => {
    expect(() => parseBackup(JSON.stringify({ app: "clave", version: 2, clips: [{ content: "a" }] }))).toThrow("invalid-backup");
    expect(parseBackup(JSON.stringify({ app: "clave", version: 1, clips: [{ content: "a" }] })).clips).toHaveLength(1);
    expect(parseBackup(JSON.stringify({ app: "swift-todo", version: 2, todos: [{ text: "a" }] })).clips).toHaveLength(1);
  });
});
