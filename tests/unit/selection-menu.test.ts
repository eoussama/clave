import type { TBadge, TMenus } from "~/lib/selection-menu";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BADGE_MS, createSelectionMenu, SAVE_SELECTION_MENU, saveSelection, selectionClip } from "~/lib/selection-menu";



/**
 * A toolbar badge that remembers what it showed.
 *
 * @returns The badge, and what it showed.
 */
function fakeBadge(): { badge: TBadge; shown: Array<string> } {
  const shown: Array<string> = [];

  return {
    shown,
    badge: {
      setBadgeText: vi.fn(async ({ text }: { text: string }) => {
        shown.push(text);
      }),
      setBadgeBackgroundColor: vi.fn(async () => {}),
    },
  };
}

describe("turning selected text into a clip", () => {
  it("keeps the text, tagged with what it holds", () => {
    expect(selectionClip("someone@example.com")).toEqual({ title: "", content: "someone@example.com", tags: ["email"], sensitive: false });
    expect(selectionClip("Groceries: milk, eggs")).toEqual({ title: "", content: "Groceries: milk, eggs", tags: [], sensitive: false });
  });

  it("tags a password, without hiding it", () => {
    expect(selectionClip("Tr0ub4dor&3")).toEqual({ title: "", content: "Tr0ub4dor&3", tags: ["password"], sensitive: false });
  });

  it("has nothing to save from blank text, or none", () => {
    expect(selectionClip("   ")).toBeNull();
    expect(selectionClip(undefined)).toBeNull();
  });
});

describe("the context menu", () => {
  it("is added on selected text, once", async () => {
    const calls: Array<string> = [];
    const menus: TMenus = {
      removeAll: vi.fn(async () => {
        calls.push("removeAll");
      }),
      create: vi.fn(() => calls.push("create")),
    };

    await createSelectionMenu(menus, "Save “%s” to Clave");

    expect(calls).toEqual(["removeAll", "create"]);
    expect(menus.create).toHaveBeenCalledWith({ id: SAVE_SELECTION_MENU, title: "Save “%s” to Clave", contexts: ["selection"] });
  });
});

describe("saving the selection", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves it as a clip, and says so on the toolbar icon for a moment", async () => {
    const add = vi.fn(async () => {});
    const { badge, shown } = fakeBadge();

    await expect(saveSelection({ menuItemId: SAVE_SELECTION_MENU, selectionText: "https://example.com" }, add, badge)).resolves.toBe(true);

    expect(add).toHaveBeenCalledWith({ title: "", content: "https://example.com", tags: ["link"], sensitive: false });
    expect(shown).toEqual(["+1"]);

    vi.advanceTimersByTime(BADGE_MS);

    expect(shown).toEqual(["+1", ""]);
  });

  it("says when it couldn't be saved", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { badge, shown } = fakeBadge();

    await expect(saveSelection({ menuItemId: SAVE_SELECTION_MENU, selectionText: "text" }, async () => Promise.reject(new Error("full")), badge)).resolves.toBe(false);

    expect(shown).toEqual(["!"]);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it("leaves other menu items, and blank selections, alone", async () => {
    const add = vi.fn(async () => {});
    const { badge, shown } = fakeBadge();

    await expect(saveSelection({ menuItemId: "other", selectionText: "text" }, add, badge)).resolves.toBe(false);
    await expect(saveSelection({ menuItemId: SAVE_SELECTION_MENU, selectionText: " " }, add, badge)).resolves.toBe(false);

    expect(add).not.toHaveBeenCalled();
    expect(shown).toEqual([]);
  });
});

describe("the context menu's details", () => {
  it("keeps the ID it was given at install, and badges in the text color", async () => {
    vi.useFakeTimers();

    const { badge } = fakeBadge();

    expect(SAVE_SELECTION_MENU).toBe("clave:save-selection");

    await saveSelection({ menuItemId: SAVE_SELECTION_MENU, selectionText: "text" }, async () => {}, badge);

    expect(badge.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: "#2D3250" });
    vi.useRealTimers();
  });

  it("logs why a selection couldn't be saved", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("full");

    await saveSelection({ menuItemId: SAVE_SELECTION_MENU, selectionText: "text" }, async () => Promise.reject(failure), fakeBadge().badge);

    expect(error).toHaveBeenCalledWith("[clave] Could not save the selected text.", failure);
  });
});
