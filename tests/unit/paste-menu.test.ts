// @vitest-environment happy-dom
import type { TClip } from "~/lib/clips/model";
import type { TPasteApi } from "~/lib/paste-menu";

import { afterEach, describe, expect, it, vi } from "vitest";

import { insertText, PASTE_LIMIT, pasteChoices, pastedClipId, pasteFromMenu, pasteLabel } from "~/lib/paste-menu";
import { makeClip } from "~/stories/fixtures";



/**
 * What a paste needs, faked.
 *
 * @param clips The clips there are.
 * @param inserted Whether putting the text in works, or why not.
 * @returns The API, and what it was asked.
 */
function fakeApi(clips: Array<TClip>, inserted: boolean | Error = true): TPasteApi & { shown: Array<string>; insert: ReturnType<typeof vi.fn>; used: ReturnType<typeof vi.fn> } {
  const shown: Array<string> = [];

  return {
    shown,
    clip: async id => clips.find(clip => clip.id === id),
    insert: vi.fn(async () => {
      if (inserted instanceof Error) {
        throw inserted;
      }

      return inserted;
    }),
    used: vi.fn(async () => {}),
    badge: {
      setBadgeText: vi.fn(async ({ text }: { text: string }) => {
        shown.push(text);
      }),
      setBadgeBackgroundColor: vi.fn(async () => {}),
    },
  };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the paste menu's clips", () => {
  it("labels a clip by its title, else its content, on one line and short, with ampersands doubled", () => {
    expect(pasteLabel({ title: "Work email", content: "x" })).toBe("Work email");
    expect(pasteLabel({ title: "", content: "  one\n two  " })).toBe("one two");
    expect(pasteLabel({ title: "", content: "x".repeat(60) })).toBe(`${"x".repeat(39)}…`);
    expect(pasteLabel({ title: "", content: "x".repeat(40) })).toBe("x".repeat(40));
    expect(pasteLabel({ title: "Tom & Jerry", content: "" })).toBe("Tom && Jerry");
  });

  it("offers the pinned clips first, then the newest, never a sensitive one, ten at most", () => {
    const clips = Array.from({ length: 14 }, (_, index) => makeClip({ id: `c${index}`, title: `Clip ${index}`, createdAt: index }));

    clips.push(makeClip({ id: "pinned", title: "Pinned", createdAt: -1, pinned: true }), makeClip({ id: "secret", title: "Secret", createdAt: 99, sensitive: true }));

    const choices = pasteChoices(clips);

    expect(choices).toHaveLength(PASTE_LIMIT);
    expect(choices.slice(0, 3)).toEqual([{ id: "clave:paste:pinned", title: "Pinned" }, { id: "clave:paste:c13", title: "Clip 13" }, { id: "clave:paste:c12", title: "Clip 12" }]);
    expect(choices.some(choice => choice.title === "Secret")).toBe(false);
  });

  it("reads the clip back from an entry, and nothing from another", () => {
    expect(pastedClipId("clave:paste:abc")).toBe("abc");
    expect(pastedClipId("clave:save-clip")).toBeNull();
    expect(pastedClipId(7)).toBeNull();
  });
});

describe("pasting a clip into a field", () => {
  /**
   * Puts a field on the page, focused, its caret where asked.
   *
   * @param value What it holds.
   * @param start Where the selection starts.
   * @param end Where it ends.
   * @returns The field.
   */
  function field(value: string, start: number, end = start): HTMLInputElement {
    const input = document.createElement("input");

    input.value = value;
    document.body.replaceChildren(input);
    input.focus();
    input.setSelectionRange(start, end);

    return input;
  }

  it("puts the text at the caret, in place of what's selected, as if typed", () => {
    const input = field("Hello world", 6, 11);
    const typed = vi.fn();

    input.addEventListener("input", typed);

    expect(insertText("there")).toBe(true);
    expect(input.value).toBe("Hello there");
    expect(typed).toHaveBeenCalledOnce();
  });

  it("asks for a snippet's fields with the page's prompt, and gives up on a cancel", () => {
    const input = field("", 0);
    // The page's own prompt (happy-dom has none).
    const ask = vi.fn((name?: string) => ({ Name: "Ada", City: "Rabat" } as Record<string, string>)[name ?? ""] ?? null);

    vi.stubGlobal("prompt", ask);

    expect(insertText("Hi {?Name}, {?Name} from {?City}!")).toBe(true);
    expect(input.value).toBe("Hi Ada, Ada from Rabat!");
    expect(ask).toHaveBeenCalledTimes(2);

    expect(insertText(" and {? Country }")).toBe(false);
    expect(input.value).toBe("Hi Ada, Ada from Rabat!");
  });

  it("adds to the end of a field that keeps no caret", () => {
    const input = field("a@b", 3);

    vi.spyOn(input, "setRangeText").mockImplementation(() => {
      throw new DOMException("No caret", "InvalidStateError");
    });

    expect(insertText(".co")).toBe(true);
    expect(input.value).toBe("a@b.co");
  });

  it("takes the end of a field that tells no selection as the caret", () => {
    const input = field("start", 0);
    const range = vi.spyOn(input, "setRangeText");

    vi.spyOn(input, "selectionStart", "get").mockReturnValue(null);
    vi.spyOn(input, "selectionEnd", "get").mockReturnValue(null);

    insertText("!");
    expect(range).toHaveBeenCalledWith("!", 5, 5, "end");
  });

  it("types into an editor, and into a field inside a component", () => {
    const editor = document.createElement("div");

    editor.contentEditable = "true";
    Object.defineProperty(editor, "isContentEditable", { value: true });
    document.body.replaceChildren(editor);
    editor.tabIndex = 0;
    editor.focus();

    const exec = vi.fn(() => true);

    Object.defineProperty(document, "execCommand", { configurable: true, value: exec });
    expect(insertText("typed")).toBe(true);
    expect(exec).toHaveBeenCalledWith("insertText", false, "typed");

    const host = document.createElement("div");
    const input = document.createElement("input");

    host.attachShadow({ mode: "open" }).append(input);
    document.body.replaceChildren(host);
    input.focus();
    expect(insertText("deep")).toBe(true);
    expect(input.value).toBe("deep");
  });

  it("puts nothing in when no field has focus", () => {
    document.body.replaceChildren(document.createElement("button"));
    (document.body.firstElementChild as HTMLElement).focus();

    expect(insertText("nowhere")).toBe(false);
  });
});

describe("pasting from the menu", () => {
  it("pastes the clip, its date filled in, into the frame clicked, and notes the use", async () => {
    const api = fakeApi([makeClip({ id: "abc", content: "On {date}" })]);

    await expect(pasteFromMenu({ menuItemId: "clave:paste:abc", frameId: 2 }, api)).resolves.toBe(true);

    expect(api.insert).toHaveBeenCalledWith(2, expect.stringMatching(/^On \w/u));
    expect(api.insert.mock.calls[0]![1]).not.toContain("{date}");
    expect(api.used).toHaveBeenCalledWith("abc");
    expect(api.shown).toEqual([]);
  });

  it("uses the top frame when the click doesn't say which", async () => {
    const api = fakeApi([makeClip({ id: "abc", content: "Text" })]);

    await pasteFromMenu({ menuItemId: "clave:paste:abc" }, api);

    expect(api.insert).toHaveBeenCalledWith(0, "Text");
  });

  it("says when the clip is gone, or couldn't be pasted", async () => {
    vi.useFakeTimers();

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("No access");

    for (const [clips, inserted] of [[[], true], [[makeClip({ id: "abc" })], false], [[makeClip({ id: "abc" })], failure]] as const) {
      const api = fakeApi([...clips], inserted);

      await expect(pasteFromMenu({ menuItemId: "clave:paste:abc" }, api)).resolves.toBe(false);
      expect(api.shown).toEqual(["!"]);
      expect(api.used).not.toHaveBeenCalled();
    }

    // Only the failure is an error: a clip gone, or a page that takes no text, isn't.
    expect(error).toHaveBeenCalledExactlyOnceWith("[clave] Could not paste a clip.", failure);
    vi.useRealTimers();
  });

  it("leaves other entries alone", async () => {
    const api = fakeApi([]);

    await expect(pasteFromMenu({ menuItemId: "clave:save-clip" }, api)).resolves.toBe(false);
    expect(api.shown).toEqual([]);
  });
});

describe("pasting's edge cases", () => {
  it("lets the page hear the paste from anywhere above the field", () => {
    const input = document.createElement("input");
    const heard = vi.fn();

    document.body.replaceChildren(input);
    document.body.addEventListener("input", heard);
    input.focus();

    expect(insertText("x")).toBe(true);
    expect(heard).toHaveBeenCalledOnce();
    document.body.removeEventListener("input", heard);
  });

  it("asks for a field once by its name, spaces around it aside", () => {
    const input = document.createElement("input");
    const ask = vi.fn(() => "Ada");

    document.body.replaceChildren(input);
    input.focus();
    vi.stubGlobal("prompt", ask);

    expect(insertText("{? Name }, {?Name}")).toBe(true);
    expect(ask).toHaveBeenCalledExactlyOnceWith("Name");
    expect(input.value).toBe("Ada, Ada");
  });
});
