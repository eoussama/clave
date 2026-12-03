import { describe, expect, it } from "vitest";

import { CLIP_LIMITS } from "~/lib/clips/limits";
import { clipKey, compareClips, createId, decodeClip, encodeClip, ID_PATTERN, idFromKey, isClipRecord, maskContent, normalizeContent, normalizeTag, normalizeTags, normalizeTitle, readRecords } from "~/lib/clips/model";



describe("ids and keys", () => {
  it("creates short IDs that fit the backup pattern", () => {
    const id = createId();

    expect(id).toHaveLength(10);
    expect(ID_PATTERN.test(id)).toBe(true);
    expect(createId()).not.toBe(id);
  });

  it("builds keys and reads IDs back out of them", () => {
    expect(clipKey("abc")).toBe("c:abc");
    expect(idFromKey("c:abc")).toBe("abc");
    expect(idFromKey("c:")).toBeNull();
    expect(idFromKey("meta")).toBeNull();
  });
});

describe("normalizing", () => {
  it("keeps titles on one line and within the limit", () => {
    expect(normalizeTitle("  A\n\tlong   title ")).toBe("A long title");
    expect(normalizeTitle("x".repeat(500))).toHaveLength(CLIP_LIMITS.maxTitleLength);
  });

  it("keeps content as it is, but blanks white space only and cuts the excess", () => {
    expect(normalizeContent("  indented\n")).toBe("  indented\n");
    expect(normalizeContent(" \n ")).toBe("");
    expect(normalizeContent("x".repeat(CLIP_LIMITS.maxContentLength + 10))).toHaveLength(CLIP_LIMITS.maxContentLength);
  });

  it("lowercases tags, drops separators, blanks and repeats, and caps their number", () => {
    expect(normalizeTag("  Hello,  World; ")).toBe("hello world");
    expect(normalizeTags(["A", "a", "", 3, "b"])).toEqual(["a", "b"]);
    expect(normalizeTags(Array.from({ length: 30 }, (_, i) => `t${i}`))).toHaveLength(CLIP_LIMITS.maxTags);
  });
});

describe("records", () => {
  const base = { title: "", content: "Body", tags: [], sensitive: false, createdAt: 1, updatedAt: 2 };

  it("writes only the fields that are set", () => {
    expect(encodeClip(base)).toEqual({ b: "Body", c: 1, u: 2 });
    expect(encodeClip({ ...base, title: "T", tags: ["x"], sensitive: true, keepOnDevice: true, extra: { z: 1 } })).toEqual({ z: 1, b: "Body", t: "T", g: ["x"], s: 1, k: 1, c: 1, u: 2 });
  });

  it("reads records back, keeping unknown fields aside", () => {
    expect(decodeClip("id", { b: "Body", c: 1, u: 2, k: 1, z: true } as never, "device")).toEqual({
      id: "id",
      title: "",
      content: "Body",
      tags: [],
      sensitive: false,
      createdAt: 1,
      updatedAt: 2,
      location: "device",
      keepOnDevice: true,
      pending: false,
      pinned: false,
      order: null,
      usedAt: null,
      uses: 0,
      sealed: null,
      file: null,
      extra: { z: true },
    });
    expect(decodeClip("id", { b: "Body", t: "T", g: ["A"], s: 1, c: 1, u: 2, k: 1, p: 1, o: -3.5 }, "sync", true, { at: 7, count: 2 })).toMatchObject({
      title: "T",
      tags: ["a"],
      sensitive: true,
      keepOnDevice: false,
      pending: true,
      pinned: true,
      order: -3.5,
      usedAt: 7,
      uses: 2,
    });
  });

  it("tells records from anything else", () => {
    expect(isClipRecord({ b: "x", c: 1, u: 1 })).toBe(true);
    expect(isClipRecord({ b: "x", c: 1, u: 1, t: "t", g: [], s: 1, k: 1 })).toBe(true);
    expect(isClipRecord(null)).toBe(false);
    expect(isClipRecord({ b: 1, c: 1, u: 1 })).toBe(false);
    expect(isClipRecord({ b: "x", c: "1", u: 1 })).toBe(false);
    expect(isClipRecord({ b: "x", c: 1 })).toBe(false);
    expect(isClipRecord({ b: "x", c: 1, u: 1, t: 2 })).toBe(false);
    expect(isClipRecord({ b: "x", c: 1, u: 1, g: "a" })).toBe(false);
    expect(isClipRecord({ b: "x", c: 1, u: 1, s: true })).toBe(false);
    expect(isClipRecord({ b: "x", c: 1, u: 1, k: 0 })).toBe(false);
  });

  it("collects records from a storage dump", () => {
    const records = readRecords({ "c:a": { b: "x", c: 1, u: 1 }, "c:b": { b: 2 }, "meta": { v: 1 } });

    expect([...records.keys()]).toEqual(["a"]);
  });

  it("orders the newest first, then by ID", () => {
    expect(compareClips({ id: "b", createdAt: 2 }, { id: "a", createdAt: 1 })).toBeLessThan(0);
    expect(compareClips({ id: "a", createdAt: 1 }, { id: "b", createdAt: 2 })).toBeGreaterThan(0);
    expect(compareClips({ id: "b", createdAt: 1 }, { id: "a", createdAt: 1 })).toBeGreaterThan(0);
    expect(compareClips({ id: "a", createdAt: 1 }, { id: "b", createdAt: 1 })).toBeLessThan(0);
    expect(compareClips({ id: "a", createdAt: 1 }, { id: "a", createdAt: 1 })).toBe(0);
  });
});

describe("model edge cases", () => {
  it("cuts a tag to the longest allowed", () => {
    expect(normalizeTag("x".repeat(CLIP_LIMITS.maxTagLength + 5))).toHaveLength(CLIP_LIMITS.maxTagLength);
  });

  it("knows every field it writes", () => {
    const clip = decodeClip("abc", { b: "body", t: "title", g: ["work"], s: 1, c: 1, u: 2, k: 1 }, "device");

    expect(clip.extra).toEqual({});
  });

  it("only takes IDs made of nothing but lowercase letters and digits", () => {
    expect(ID_PATTERN.test("abc-")).toBe(false);
    expect(ID_PATTERN.test("abc")).toBe(true);
  });

  it("only keeps a clip on the device when it's there and was asked to be", () => {
    expect(decodeClip("abc", { b: "body", c: 1, u: 1 }, "device").keepOnDevice).toBe(false);
    expect(decodeClip("abc", { b: "body", c: 1, u: 1, k: 1 }, "sync").keepOnDevice).toBe(false);
    expect(decodeClip("abc", { b: "body", c: 1, u: 1, k: 1 }, "device").keepOnDevice).toBe(true);
  });
});

describe("hiding sensitive content", () => {
  it("shows a dot per character, at most 30", () => {
    expect(maskContent("abc")).toBe("•••");
    expect(maskContent("x".repeat(80))).toBe("•".repeat(30));
    // Sealed, its length is unknown: dots of no telling length.
    expect(maskContent("")).toBe("•".repeat(10));
  });
});

describe("the newer record fields", () => {
  const base = { b: "x", c: 1, u: 1 };

  it("refuses a pin mark, a place or a seal of the wrong kind", () => {
    expect(isClipRecord({ ...base, p: 2 })).toBe(false);
    expect(isClipRecord({ ...base, o: "1" })).toBe(false);
    expect(isClipRecord({ ...base, o: Number.NaN })).toBe(false);
    expect(isClipRecord({ ...base, e: 5 })).toBe(false);
    expect(isClipRecord({ ...base, p: 1, o: 2.5, e: "sealed" })).toBe(true);
  });

  it("reads them as fields it knows, not ones kept aside", () => {
    const clip = decodeClip("a", { ...base, s: 1, p: 1, o: 2.5, e: "sealed" }, "sync");

    expect(clip).toMatchObject({ pinned: true, order: 2.5, sealed: "sealed" });
    expect(clip.extra).toEqual({});
  });
});
