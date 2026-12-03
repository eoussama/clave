import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createFileStore, FILE_GRACE_MS, FILE_LIMITS } from "~/lib/clips/files";



afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the files' store", () => {
  it("keeps files, reads them back, and opens the database once", async () => {
    const factory = new IDBFactory();
    const open = vi.spyOn(factory, "open");
    const files = createFileStore(factory);

    await files.put("a", new Blob(["one"], { type: "text/plain" }));
    await files.put("b", new Blob(["two"]));

    expect(await (await files.get("a"))!.text()).toBe("one");
    expect((await files.get("a"))!.type).toBe("text/plain");
    expect(await files.get("missing")).toBeNull();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("prunes the files of clips gone a while, and keeps those of clips here or gone just now", async () => {
    const clock = { now: 1_000 };
    const files = createFileStore(new IDBFactory(), () => clock.now);

    await files.put("kept", new Blob(["1"]));
    await files.put("gone", new Blob(["2"]));
    clock.now = 5_000;
    await files.put("recent", new Blob(["3"]));

    expect(await files.prune(new Set(["kept"]), 2_000)).toBe(1);
    expect(await files.get("kept")).not.toBeNull();
    expect(await files.get("gone")).toBeNull();
    expect(await files.get("recent")).not.toBeNull();
    expect(await files.prune(new Set(), 5_000)).toBe(1);
    expect(await files.prune(new Set(), 10_000)).toBe(1);
    expect(await files.get("recent")).toBeNull();
  });

  it("reports a database that can't be opened", async () => {
    const factory = new IDBFactory();

    vi.spyOn(factory, "open").mockImplementation(() => {
      const request = {} as IDBOpenDBRequest;

      queueMicrotask(() => request.onerror?.(new Event("error")));

      return request;
    });

    await expect(createFileStore(factory).get("a")).rejects.toBeUndefined();
  });

  it("reports a file that couldn't be written", async () => {
    const quota = new DOMException("The disk is full.", "QuotaExceededError");
    const transaction = { error: quota, objectStore: () => ({ put: () => {} }) } as unknown as IDBTransaction;
    const database = { transaction: () => transaction } as unknown as IDBDatabase;
    const factory = new IDBFactory();

    vi.spyOn(factory, "open").mockImplementation(() => {
      const request = { result: database } as IDBOpenDBRequest;

      queueMicrotask(() => request.onsuccess?.(new Event("success")));

      return request;
    });

    const put = createFileStore(factory).put("a", new Blob(["x"]));

    // The write aborts, as it does when the disk is full.
    await vi.waitFor(() => expect(transaction.onabort).toBeTypeOf("function"));
    transaction.onabort!(new Event("abort"));
    await expect(put).rejects.toBe(quota);
  });

  it("uses the browser's own IndexedDB and clock by default", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());

    const files = createFileStore();

    await files.put("a", new Blob(["x"]));
    expect(await files.prune(new Set(), Date.now() + 1)).toBe(1);
  });

  it("limits a file to 25 MB", () => {
    expect(FILE_LIMITS.maxBytes).toBe(25 * 1024 * 1024);
    expect(FILE_GRACE_MS).toBe(60 * 60 * 1000);
  });
});
