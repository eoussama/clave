import { describe, expect, it, vi } from "vitest";

import { classifyStorageError, ClipError } from "~/lib/clips/errors";
import { DEFAULT_SYNC_LIMITS, FLUSH_ALARM, resolveSyncLimits } from "~/lib/clips/limits";
import { withLock } from "~/lib/clips/lock";
import { areaBytes, itemBytes } from "~/lib/clips/size";
import { isOneOf, same } from "~/lib/clips/values";
import { WriteBudget } from "~/lib/clips/write-budget";

import { memoryArea } from "./helpers";



describe("limits", () => {
  it("uses what the browser reports, else the documented defaults", () => {
    expect(resolveSyncLimits(undefined)).toEqual(DEFAULT_SYNC_LIMITS);
    expect(resolveSyncLimits({ QUOTA_BYTES: 5, QUOTA_BYTES_PER_ITEM: -1, MAX_ITEMS: "9", MAX_WRITE_OPERATIONS_PER_MINUTE: 6, MAX_WRITE_OPERATIONS_PER_HOUR: Number.NaN })).toEqual({
      ...DEFAULT_SYNC_LIMITS,
      quotaBytes: 5,
      writesPerMinute: 6,
    });
  });
});

describe("errors", () => {
  it("sorts storage errors by what to do about them", () => {
    expect(classifyStorageError(new Error("Resource::kMaxWriteOperationsPerMinute quota exceeded"))).toBe("rate-limit");
    expect(classifyStorageError(new Error("MAX_SUSTAINED_WRITE_OPERATIONS_PER_MINUTE quota exceeded"))).toBe("rate-limit");
    expect(classifyStorageError(new Error("QUOTA_BYTES quota exceeded"))).toBe("quota");
    expect(classifyStorageError("MAX_ITEMS reached")).toBe("quota");
    expect(classifyStorageError(new Error("Please set webextensions.storage.sync.enabled to true"))).toBe("unavailable");
    expect(classifyStorageError(new Error("The storage API will not work with a temporary addon ID"))).toBe("unavailable");
    expect(classifyStorageError(new Error("Something else"))).toBe("unknown");
  });

  it("names refusals by code", () => {
    const error = new ClipError("empty");

    expect(error).toMatchObject({ name: "ClipError", code: "empty", message: "empty" });
    expect(new ClipError("not-found", "Gone").message).toBe("Gone");
  });
});

describe("sizes", () => {
  it("counts UTF-8 bytes of keys and JSON values", () => {
    expect(itemBytes("k", "é")).toBe(1 + 4);
    expect(areaBytes({ a: 1, b: "x" })).toBe(2 + 4);
  });
});

describe("values", () => {
  it("compares stored values and checks fixed choices", () => {
    expect(same({ a: [1] }, { a: [1] })).toBe(true);
    expect(same({ a: 1 }, { a: 2 })).toBe(false);
    expect(isOneOf(["a", "b"], "a")).toBe(true);
    expect(isOneOf(["a", "b"], 1)).toBe(false);
  });
});

describe("write budget", () => {
  it("reserves writes until a window is full, then says how long to wait", async () => {
    const clock = { now: 1_000_000 };
    const area = memoryArea("session");
    const budget = new WriteBudget(area, { writesPerMinute: 3, writesPerHour: 100 }, () => clock.now);

    expect(await budget.reserve(0)).toBe(0);
    expect(await budget.reserve(2)).toBe(0);

    const wait = await budget.reserve(1);

    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(60_000);

    clock.now += 60_001;
    expect(await budget.reserve(1)).toBe(0);
  });

  it("waits a whole window when more writes are asked than fit at all", async () => {
    const budget = new WriteBudget(memoryArea("session"), { writesPerMinute: 1, writesPerHour: 1 }, () => 5);

    expect(await budget.reserve(3)).toBe(60 * 60_000);
  });

  it("reads a broken log as no writes, and uses the real clock by default", async () => {
    const area = memoryArea("session");

    await area.set({ writeLog: "nonsense" });
    expect(await new WriteBudget(area, DEFAULT_SYNC_LIMITS).reserve(1)).toBe(0);
  });
});

describe("lock", () => {
  it("runs tasks one at a time through the Web Locks API", async () => {
    const order: Array<string> = [];

    await Promise.all([
      withLock("test", async () => {
        order.push("a");
        await Promise.resolve();
        order.push("b");
      }),
      withLock("test", () => {
        order.push("c");
      }),
    ]);

    expect(order).toEqual(["a", "b", "c"]);
  });

  it("queues tasks in memory where the API is missing, and keeps going after a failure", async () => {
    vi.stubGlobal("navigator", {});

    const failed = withLock("test", () => {
      throw new Error("Boom");
    });

    await expect(failed).rejects.toThrow("Boom");
    expect(await withLock("test", () => 42)).toBe(42);

    vi.unstubAllGlobals();
  });
});

describe("foundation edge cases", () => {
  it("falls back from a quota of zero", () => {
    expect(resolveSyncLimits({ QUOTA_BYTES: 0, MAX_ITEMS: 0 })).toEqual(resolveSyncLimits({}));
  });

  it("names the flush alarm, which outlives an update", () => {
    expect(FLUSH_ALARM).toBe("clave:flush");
  });

  it("tells rate limits and quotas however the browser spells them", () => {
    expect(classifyStorageError(new Error("Resource::kMaxSustainedWriteOperationsPerMinute exceeded"))).toBe("rate-limit");
    expect(classifyStorageError(new Error("Resource::kMaxItems exceeded"))).toBe("quota");
  });

  it("holds a Web Lock when the browser has them", async () => {
    const request = vi.fn(async (_name: string, task: () => Promise<number>) => task());

    vi.stubGlobal("navigator", { locks: { request } });

    await expect(withLock("clips", () => 7)).resolves.toBe(7);
    expect(request).toHaveBeenCalledWith("clips", expect.any(Function));

    vi.unstubAllGlobals();
  });

  it("queues in memory with no navigator at all", async () => {
    vi.stubGlobal("navigator", undefined);

    await expect(withLock("clips", () => 8)).resolves.toBe(8);

    vi.unstubAllGlobals();
  });
});

describe("write budget windows", () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;

  it("says exactly how long until the oldest write in the way falls out of the window", async () => {
    const clock = { now: 1_000_000 };
    const budget = new WriteBudget(memoryArea("session"), { writesPerMinute: 3, writesPerHour: 1_000 }, () => clock.now);

    expect(await budget.reserve(1)).toBe(0);
    clock.now += 10_000;
    expect(await budget.reserve(1)).toBe(0);
    clock.now += 10_000;
    expect(await budget.reserve(1)).toBe(40_000);
  });

  it("logs one time per write, under its own key", async () => {
    const area = memoryArea("session");
    const budget = new WriteBudget(area, { writesPerMinute: 3, writesPerHour: 1_000 }, () => 5);

    expect(await budget.reserve(1)).toBe(0);
    expect(await budget.reserve(1)).toBe(0);
    expect(area.data.get("writeLog")).toEqual([5, 5]);
  });

  it("keeps a margin under the hourly limit", async () => {
    const budget = new WriteBudget(memoryArea("session"), { writesPerMinute: 1_000, writesPerHour: 10 }, () => 5);

    expect(await budget.reserve(9)).toBe(0);
    expect(await budget.reserve(1)).toBeGreaterThan(0);
  });

  it("forgets writes a whole window old", async () => {
    const now = 10 * HOUR;
    const area = memoryArea("session");

    await area.set({ writeLog: [now - HOUR] });
    expect(await new WriteBudget(area, { writesPerMinute: 1_000, writesPerHour: 2 }, () => now).reserve(1)).toBe(0);

    await area.set({ writeLog: [now - MINUTE] });
    expect(await new WriteBudget(area, { writesPerMinute: 2, writesPerHour: 1_000 }, () => now).reserve(1)).toBe(0);
  });

  it("only counts times in the log", async () => {
    const area = memoryArea("session");

    await area.set({ writeLog: ["99999999999999"] });
    expect(await new WriteBudget(area, { writesPerMinute: 2, writesPerHour: 2 }, () => 5).reserve(1)).toBe(0);
  });

  it("leaves the log alone when nothing is written", async () => {
    const area = memoryArea("session");
    const now = 10 * HOUR;

    await area.set({ writeLog: [1] });
    expect(await new WriteBudget(area, { writesPerMinute: 2, writesPerHour: 2 }, () => now).reserve(0)).toBe(0);
    expect(area.data.get("writeLog")).toEqual([1]);
  });
});
