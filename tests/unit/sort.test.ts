import type { TClip } from "~/lib/clips/model";

import { describe, expect, it } from "vitest";

import { canReorder, orderKey, placeBetween, sortClips } from "~/lib/clips/sort";



type TSortable = Pick<TClip, "id" | "title" | "content" | "sensitive" | "createdAt" | "pinned" | "order" | "usedAt" | "uses">;

/**
 * A clip to sort, with plain defaults.
 *
 * @param id Its ID.
 * @param fields What differs.
 * @returns The clip.
 */
function clip(id: string, fields: Partial<TSortable> = {}): TSortable {
  return { id, title: "", content: id, sensitive: false, createdAt: 0, pinned: false, order: null, usedAt: null, uses: 0, ...fields };
}

const ids = (clips: ReadonlyArray<TSortable>): Array<string> => clips.map(item => item.id);

describe("sorting the list", () => {
  const a = clip("a", { createdAt: 1, title: "banana", usedAt: 30, uses: 1 });
  const b = clip("b", { createdAt: 2, title: "Apple", usedAt: null, uses: 0 });
  const c = clip("c", { createdAt: 3, title: "cherry", usedAt: 10, uses: 5 });

  it("orders by when clips were saved, either way", () => {
    expect(ids(sortClips([a, b, c], "newest"))).toEqual(["c", "b", "a"]);
    expect(ids(sortClips([a, b, c], "oldest"))).toEqual(["a", "b", "c"]);
    expect(ids(sortClips([c, a, b], "oldest"))).toEqual(["a", "b", "c"]);
  });

  it("orders by use on this device: the latest first, or the most", () => {
    expect(ids(sortClips([a, b, c], "used"))).toEqual(["a", "c", "b"]);
    expect(ids(sortClips([clip("x", { usedAt: 3 }), clip("y", { usedAt: 5 })], "used"))).toEqual(["y", "x"]);
    expect(ids(sortClips([clip("y", { usedAt: 5 }), clip("x", { usedAt: 3 })], "used"))).toEqual(["y", "x"]);
    expect(ids(sortClips([a, b, c], "frequent"))).toEqual(["c", "a", "b"]);
    // As often used, the latest goes first; never used, the newest.
    expect(ids(sortClips([clip("x", { uses: 2, usedAt: 5 }), clip("y", { uses: 2, usedAt: 9 })], "frequent"))).toEqual(["y", "x"]);
    expect(ids(sortClips([clip("x", { createdAt: 1 }), clip("y", { createdAt: 2 })], "used"))).toEqual(["y", "x"]);
    expect(ids(sortClips([clip("x", { createdAt: 1, usedAt: 4 }), clip("y", { createdAt: 2 })], "used"))).toEqual(["x", "y"]);
    expect(ids(sortClips([clip("x", { createdAt: 1, uses: 1 }), clip("y", { createdAt: 2, uses: 1, usedAt: 3 })], "frequent"))).toEqual(["y", "x"]);
    expect(ids(sortClips([clip("x", { createdAt: 1, uses: 1, usedAt: 3 }), clip("y", { createdAt: 2, uses: 1 })], "frequent"))).toEqual(["x", "y"]);
    expect(ids(sortClips([clip("x", { createdAt: 1 }), clip("y", { createdAt: 2 })], "frequent"))).toEqual(["y", "x"]);
  });

  it("orders by title, ignoring case, by the content without one, but never a hidden one", () => {
    const untitled = clip("u", { content: "Avocado" });
    const hidden = clip("h", { content: "aaa secret", sensitive: true });

    expect(ids(sortClips([a, b, c, untitled, hidden], "title"))).toEqual(["h", "b", "u", "a", "c"]);
    expect(ids(sortClips([clip("x", { title: "item 10" }), clip("y", { title: "item 9" })], "title"))).toEqual(["y", "x"]);
    expect(ids(sortClips([clip("x", { title: "Same", createdAt: 1 }), clip("y", { title: "same", createdAt: 2 })], "title"))).toEqual(["y", "x"]);
  });

  it("orders by the user's own order, by when they were saved until moved", () => {
    const moved = clip("m", { createdAt: 9, order: -1.5 });

    expect(ids(sortClips([a, b, c], "custom"))).toEqual(["c", "b", "a"]);
    expect(ids(sortClips([a, b, c, moved], "custom"))).toEqual(["c", "b", "m", "a"]);
    expect(orderKey({ order: null, createdAt: 5 })).toBe(-5);
    expect(orderKey({ order: 3, createdAt: 5 })).toBe(3);
  });

  it("keeps pinned clips first, whatever the order", () => {
    expect(ids(sortClips([a, b, { ...c, pinned: false }, { ...a, id: "p", pinned: true }], "newest"))).toEqual(["p", "c", "b", "a"]);
  });

  it("breaks ties the same way everywhere", () => {
    expect(ids(sortClips([clip("y", { order: 1 }), clip("x", { order: 1 })], "custom"))).toEqual(["x", "y"]);
  });

  it("lets clips be moved by hand only in the newest-first order and the user's own", () => {
    expect(["newest", "oldest", "used", "frequent", "title", "custom"].filter(sort => canReorder(sort as never))).toEqual(["newest", "custom"]);
  });
});

describe("moving a clip in the user's own order", () => {
  const group = [clip("a", { order: 10 }), clip("b", { order: 20 }), clip("c", { order: 30 })];

  it("lands it halfway between its new neighbors", () => {
    expect(placeBetween(group, "c", 1)).toEqual(new Map([["c", 15]]));
    expect(placeBetween(group, "a", 1)).toEqual(new Map([["a", 25]]));
  });

  it("puts it a step past the first or the last", () => {
    expect(placeBetween(group, "c", 0)).toEqual(new Map([["c", 10 - 1_024]]));
    expect(placeBetween(group, "a", 2)).toEqual(new Map([["a", 30 + 1_024]]));
    expect(placeBetween(group, "a", 99)).toEqual(new Map([["a", 30 + 1_024]]));
    expect(placeBetween(group, "a", -5)).toEqual(new Map([["a", 20 - 1_024]]));
  });

  it("starts from when a clip was saved when it never moved", () => {
    expect(placeBetween([clip("a", { createdAt: 300 }), clip("b", { createdAt: 100 })], "a", 1)).toEqual(new Map([["a", -100 + 1_024]]));
  });

  it("places a clip alone anywhere", () => {
    expect(placeBetween([clip("a")], "a", 0)).toEqual(new Map([["a", 0]]));
  });

  it("spaces the whole group out again when two neighbors are too close to fit between", () => {
    const tied = [clip("a", { createdAt: 5 }), clip("b", { createdAt: 5 }), clip("c", { createdAt: 1 })];

    expect(placeBetween(tied, "c", 1)).toEqual(new Map([["a", 1_024], ["c", 2_048], ["b", 3_072]]));
  });

  it("keeps finding room in the same gap, sixty times over", () => {
    let clips = [clip("a", { order: 0 }), clip("b", { order: 1 }), clip("m", { order: 2 })];

    for (let i = 0; i < 60; i++) {
      const places = placeBetween(clips, "m", 1);

      clips = sortClips(clips.map(item => ({ ...item, order: places.get(item.id) ?? item.order })), "custom");
      expect(ids(clips)).toEqual(["a", "m", "b"]);

      // Moved back out each time, so the next move lands in the same, ever smaller gap.
      clips = clips.map(item => (item.id === "m" ? { ...item, order: Math.max(...clips.map(other => other.order!)) + 1 } : item));
      clips = sortClips(clips, "custom");
    }
  });

  it("renumbers without the moved clip when it isn't in the group", () => {
    const tied = [clip("a", { order: 1 }), clip("b", { order: 1 })];

    expect(placeBetween(tied, "z", 1)).toEqual(new Map([["a", 1_024], ["b", 2_048]]));
  });
});

describe("moving a clip into a gap too small to split", () => {
  it("spaces the group out when halfway lands on either neighbor", () => {
    const low = [clip("a", { order: 1 }), clip("b", { order: 1 + Number.EPSILON }), clip("m", { order: 5 })];
    const high = [clip("a", { order: 1 - Number.EPSILON / 2 }), clip("b", { order: 1 }), clip("m", { order: 5 })];

    expect(placeBetween(low, "m", 1)).toEqual(new Map([["a", 1_024], ["m", 2_048], ["b", 3_072]]));
    expect(placeBetween(high, "m", 1)).toEqual(new Map([["a", 1_024], ["m", 2_048], ["b", 3_072]]));
  });
});
