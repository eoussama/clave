// @vitest-environment happy-dom
import type { TBadge, TClipMenuApi, TFieldText, TMenus } from "~/lib/clip-menu";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BADGE_MS, createClipMenus, menuClip, readField, SAVE_CLIP_MENU, saveFromMenu } from "~/lib/clip-menu";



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

/**
 * What the menu click needs, faked.
 *
 * @param field What the field clicked holds, or why it can't be read.
 * @returns The API, and what the badge showed.
 */
function fakeApi(field: TFieldText | null | Error = null): TClipMenuApi & { shown: Array<string>; add: ReturnType<typeof vi.fn>; readField: ReturnType<typeof vi.fn> } {
  const { badge, shown } = fakeBadge();

  return {
    shown,
    badge,
    add: vi.fn(async () => {}),
    readField: vi.fn(async () => {
      if (field instanceof Error) {
        throw field;
      }

      return field;
    }),
  };
}

/**
 * Puts a field on the page and focuses it, as a right-click does.
 *
 * @param field The field.
 * @returns The field.
 */
function focusField<T extends HTMLElement>(field: T): T {
  document.body.replaceChildren(field);
  field.focus();

  return field;
}

/**
 * Creates an input.
 *
 * @param type Its type.
 * @param value What it holds.
 * @param autocomplete What the page says it is for.
 * @returns The input.
 */
function input(type: string, value: string, autocomplete = ""): HTMLInputElement {
  const element = document.createElement("input");

  element.type = type;
  element.value = value;
  element.autocomplete = autocomplete as AutoFill;

  return element;
}

describe("turning text from a page into a clip", () => {
  it("keeps the text, tagged with what it holds", () => {
    expect(menuClip("someone@example.com")).toEqual({ title: "", content: "someone@example.com", tags: ["email"], sensitive: false });
    expect(menuClip("Groceries: milk, eggs")).toEqual({ title: "", content: "Groceries: milk, eggs", tags: [], sensitive: false });
  });

  it("tags a password without hiding it, unless it came from a secret field", () => {
    expect(menuClip("Tr0ub4dor&3")).toEqual({ title: "", content: "Tr0ub4dor&3", tags: ["password"], sensitive: false });
    expect(menuClip("Tr0ub4dor&3", true)).toEqual({ title: "", content: "Tr0ub4dor&3", tags: ["password"], sensitive: true });
  });

  it("has nothing to save from blank text, or none", () => {
    expect(menuClip("   ")).toBeNull();
    expect(menuClip(undefined)).toBeNull();
  });
});

describe("reading the field right-clicked", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("reads a password field as a secret", () => {
    focusField(input("password", "hunter2"));

    expect(readField()).toEqual({ text: "hunter2", sensitive: true });
  });

  it("reads a field the page marks for a password, a code or a card as a secret", () => {
    for (const autocomplete of ["current-password", "new-password", "one-time-code", "cc-number", "section-pay cc-csc"]) {
      focusField(input("text", "123456", autocomplete));

      expect(readField()).toEqual({ text: "123456", sensitive: true });
    }

    focusField(input("text", "Ada", "name"));
    expect(readField()).toEqual({ text: "Ada", sensitive: false });
  });

  it("reads the part selected, or all of it", () => {
    const field = focusField(input("text", "Hello world"));

    expect(readField()).toEqual({ text: "Hello world", sensitive: false });

    field.setSelectionRange(6, 11);
    expect(readField()).toEqual({ text: "world", sensitive: false });

    field.setSelectionRange(3, 3);
    expect(readField()).toEqual({ text: "Hello world", sensitive: false });
  });

  it("reads a text area, never as a secret", () => {
    const area = document.createElement("textarea");

    area.value = "Line one\nLine two";
    focusField(area);

    expect(readField()).toEqual({ text: "Line one\nLine two", sensitive: false });
  });

  it("reads a field that allows no selection, whole", () => {
    const field = focusField(input("email", "ada@example.com"));

    vi.spyOn(field, "selectionStart", "get").mockReturnValue(null);

    expect(readField()).toEqual({ text: "ada@example.com", sensitive: false });
  });

  it("reads editable text, the part selected or all of it", () => {
    const editor = document.createElement("div");

    editor.contentEditable = "true";
    editor.tabIndex = 0;
    editor.textContent = "Some notes";
    focusField(editor);
    Object.defineProperty(editor, "isContentEditable", { value: true });
    Object.defineProperty(editor, "innerText", { value: "Some notes" });

    expect(readField()).toEqual({ text: "Some notes", sensitive: false });

    const range = document.createRange();

    range.setStart(editor.firstChild!, 5);
    range.setEnd(editor.firstChild!, 10);
    document.getSelection()?.removeAllRanges();
    document.getSelection()?.addRange(range);

    expect(readField()).toEqual({ text: "notes", sensitive: false });
    document.getSelection()?.removeAllRanges();

    // A frame without a selection to ask.
    vi.spyOn(document, "getSelection").mockReturnValue(null);
    expect(readField()).toEqual({ text: "Some notes", sensitive: false });
    vi.restoreAllMocks();
  });

  it("finds a field inside a component's shadow tree", () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const field = input("password", "s3cret");

    shadow.append(field);
    document.body.replaceChildren(host);
    field.focus();

    expect(readField()).toEqual({ text: "s3cret", sensitive: true });
  });

  it("reads nothing when nothing at all has focus", () => {
    vi.spyOn(document, "activeElement", "get").mockReturnValue(null);
    expect(readField()).toBeNull();
    vi.restoreAllMocks();
  });

  it("reads nothing when no field has focus", () => {
    const button = focusField(document.createElement("button"));

    expect(document.activeElement).toBe(button);
    expect(readField()).toBeNull();
  });
});

describe("the context menu", () => {
  it("is added on selected text and in fields, once", async () => {
    const calls: Array<string> = [];
    const menus: TMenus = {
      removeAll: vi.fn(async () => {
        calls.push("removeAll");
      }),
      create: vi.fn(() => calls.push("create")),
    };

    await createClipMenus(menus, { save: "Save as Clip", paste: "Paste a Clip" });

    expect(calls).toEqual(["removeAll", "create"]);
    expect(menus.create).toHaveBeenCalledWith({ id: SAVE_CLIP_MENU, title: "Save as Clip", contexts: ["selection", "editable"] });
  });

  it("offers clips to paste in fields, under their own submenu", async () => {
    const menus: TMenus = { removeAll: vi.fn(async () => {}), create: vi.fn() };

    await createClipMenus(menus, { save: "Save as Clip", paste: "Paste a Clip" }, [{ id: "clave:paste:a", title: "One" }, { id: "clave:paste:b", title: "Two" }]);

    expect(vi.mocked(menus.create).mock.calls.map(([item]) => item)).toEqual([
      { id: SAVE_CLIP_MENU, title: "Save as Clip", contexts: ["selection", "editable"] },
      { id: "clave:paste", title: "Paste a Clip", contexts: ["editable"] },
      { id: "clave:paste:a", title: "One", contexts: ["editable"], parentId: "clave:paste" },
      { id: "clave:paste:b", title: "Two", contexts: ["editable"], parentId: "clave:paste" },
    ]);
  });
});

describe("saving from the menu", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves the selection as a clip, and says so on the toolbar icon for a moment", async () => {
    const api = fakeApi();

    await expect(saveFromMenu({ menuItemId: SAVE_CLIP_MENU, selectionText: "https://example.com" }, api)).resolves.toBe(true);

    expect(api.readField).not.toHaveBeenCalled();
    expect(api.add).toHaveBeenCalledWith({ title: "", content: "https://example.com", tags: ["link"], sensitive: false });
    expect(api.shown).toEqual(["+1"]);

    vi.advanceTimersByTime(BADGE_MS);

    expect(api.shown).toEqual(["+1", ""]);
  });

  it("saves a password field's text as a sensitive clip, read from the frame clicked", async () => {
    const api = fakeApi({ text: "hunter2", sensitive: true });

    await expect(saveFromMenu({ menuItemId: SAVE_CLIP_MENU, editable: true, frameId: 3 }, api)).resolves.toBe(true);

    expect(api.readField).toHaveBeenCalledWith(3);
    expect(api.add).toHaveBeenCalledWith({ title: "", content: "hunter2", tags: [], sensitive: true });
  });

  it("reads the top frame when the click doesn't say which", async () => {
    const api = fakeApi({ text: "notes", sensitive: false });

    await saveFromMenu({ menuItemId: SAVE_CLIP_MENU, editable: true }, api);

    expect(api.readField).toHaveBeenCalledWith(0);
  });

  it("falls back on the selection when the field can't be read, or holds nothing", async () => {
    for (const field of [new Error("No access"), null, { text: " ", sensitive: true }]) {
      const api = fakeApi(field);

      await expect(saveFromMenu({ menuItemId: SAVE_CLIP_MENU, editable: true, selectionText: "Selected" }, api)).resolves.toBe(true);
      expect(api.add).toHaveBeenCalledWith({ title: "", content: "Selected", tags: [], sensitive: false });
    }
  });

  it("says when there was nothing to save, or it couldn't be saved", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("full");
    const empty = fakeApi();
    const full = fakeApi();

    full.add.mockRejectedValue(failure);

    await expect(saveFromMenu({ menuItemId: SAVE_CLIP_MENU, selectionText: " " }, empty)).resolves.toBe(false);
    await expect(saveFromMenu({ menuItemId: SAVE_CLIP_MENU, selectionText: "text" }, full)).resolves.toBe(false);

    expect(empty.add).not.toHaveBeenCalled();
    expect(empty.shown).toEqual(["!"]);
    expect(full.shown).toEqual(["!"]);
    expect(error).toHaveBeenCalledWith("[clave] Could not save a clip from the menu.", failure);
    error.mockRestore();
  });

  it("leaves other menu items alone", async () => {
    const api = fakeApi();

    await expect(saveFromMenu({ menuItemId: "other", selectionText: "text" }, api)).resolves.toBe(false);

    expect(api.add).not.toHaveBeenCalled();
    expect(api.shown).toEqual([]);
  });

  it("keeps the ID it was given at install, and badges in the text color", async () => {
    const api = fakeApi();

    expect(SAVE_CLIP_MENU).toBe("clave:save-clip");

    await saveFromMenu({ menuItemId: SAVE_CLIP_MENU, selectionText: "text" }, api);

    expect(api.badge.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: "#2D3250" });
  });
});
