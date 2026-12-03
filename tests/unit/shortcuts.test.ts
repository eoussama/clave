// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { isPasteNow, isTyping, shortcutFor, SHORTCUTS } from "~/lib/shortcuts";



function key(name: string, modifiers: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = {}): { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean } {
  return {
    key: name,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...modifiers,
  };
}

const LIST = { typing: false, dialog: false };
const TYPING = { typing: true, dialog: false };
const DIALOG = { typing: true, dialog: true };

describe("shortcuts", () => {
  it("maps letters to actions on the list, in either case", () => {
    expect(shortcutFor(key("n"), LIST)).toBe("new");
    expect(shortcutFor(key("N", { shiftKey: true }), LIST)).toBe("new");
    expect(shortcutFor(key("/"), LIST)).toBe("search");
    expect(shortcutFor(key("c"), LIST)).toBe("copy");
    expect(shortcutFor(key("e"), LIST)).toBe("edit");
    expect(shortcutFor(key("o"), LIST)).toBe("view");
    expect(shortcutFor(key("?", { shiftKey: true }), LIST)).toBe("help");
    expect(shortcutFor(key("x"), LIST)).toBeNull();
  });

  it("moves between rows with the arrows, even from the search box", () => {
    expect(shortcutFor(key("ArrowDown"), LIST)).toBe("next");
    expect(shortcutFor(key("ArrowUp"), LIST)).toBe("previous");
    expect(shortcutFor(key("ArrowDown"), TYPING)).toBe("next");
  });

  it("leaves letters alone while typing, and keys with modifiers to the browser", () => {
    expect(shortcutFor(key("n"), TYPING)).toBeNull();
    expect(shortcutFor(key("n", { ctrlKey: true }), LIST)).toBeNull();
    expect(shortcutFor(key("c", { metaKey: true }), LIST)).toBeNull();
    expect(shortcutFor(key("ArrowDown", { altKey: true }), LIST)).toBeNull();
  });

  it("saves with Ctrl or Cmd and Enter in a dialog, where nothing else applies", () => {
    expect(shortcutFor(key("Enter", { ctrlKey: true }), DIALOG)).toBe("save");
    expect(shortcutFor(key("Enter", { metaKey: true }), DIALOG)).toBe("save");
    expect(shortcutFor(key("Enter", { ctrlKey: true }), LIST)).toBeNull();
    expect(shortcutFor(key("ArrowDown"), DIALOG)).toBeNull();
    expect(shortcutFor(key("Enter"), DIALOG)).toBeNull();
  });

  it("tells Ctrl+Shift+V, which saves its paste right away, from other pastes", () => {
    expect(isPasteNow(key("V", { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(isPasteNow(key("v", { metaKey: true, shiftKey: true }))).toBe(true);
    expect(isPasteNow(key("v", { ctrlKey: true }))).toBe(false);
    expect(isPasteNow(key("V", { shiftKey: true }))).toBe(false);
    expect(isPasteNow(key("V", { ctrlKey: true, shiftKey: true, altKey: true }))).toBe(false);
    expect(isPasteNow(key("C", { ctrlKey: true, shiftKey: true }))).toBe(false);
  });

  it("lists every shortcut for the help", () => {
    expect(SHORTCUTS).toEqual([
      { keys: ["N"], action: "new" },
      { keys: ["Ctrl", "V"], action: "paste" },
      { keys: ["Ctrl", "Shift", "V"], action: "pasteNow" },
      { keys: ["/"], action: "search" },
      { keys: ["↓"], action: "next" },
      { keys: ["↑"], action: "previous" },
      { keys: ["C"], action: "copy" },
      { keys: ["O"], action: "view" },
      { keys: ["E"], action: "edit" },
      { keys: ["Alt", "↑ ↓"], action: "move" },
      { keys: ["Shift", "F10"], action: "menu" },
      { keys: ["Ctrl", "Enter"], action: "save" },
      { keys: ["?"], action: "help" },
    ]);
  });

  it("tells text fields from other elements", () => {
    const make = <T extends HTMLElement>(tag: string, props: Partial<T> = {}): T => Object.assign(document.createElement(tag) as T, props);

    expect(isTyping(null)).toBe(false);
    expect(isTyping(make("textarea"))).toBe(true);
    expect(isTyping(make("select"))).toBe(true);
    expect(isTyping(make<HTMLInputElement>("input", { type: "search" }))).toBe(true);
    for (const type of ["button", "checkbox", "radio", "submit", "reset"]) {
      expect(isTyping(make<HTMLInputElement>("input", { type }))).toBe(false);
    }
    expect(isTyping(make("button"))).toBe(false);

    const editable = make("div");

    Object.defineProperty(editable, "isContentEditable", { value: true });
    expect(isTyping(editable)).toBe(true);
    expect(isTyping(document.createElementNS("http://www.w3.org/2000/svg", "svg"))).toBe(false);
  });
});

describe("modified keys", () => {
  it("only takes Ctrl with Enter as a shortcut", () => {
    expect(shortcutFor(key("s", { ctrlKey: true }), DIALOG)).toBeNull();
    expect(shortcutFor(key("Enter", { ctrlKey: true }), DIALOG)).toBe("save");
  });
});
