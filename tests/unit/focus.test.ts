// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { firstField, focusables, trapTab } from "~/lib/focus";



/**
 * Builds a key press.
 *
 * @param key The key.
 * @param shiftKey Whether Shift is held.
 * @returns The key press and its preventDefault spy.
 */
function press(key: string, shiftKey = false): { key: string; shiftKey: boolean; preventDefault: () => void } {
  return { key, shiftKey, preventDefault: vi.fn() };
}

let root: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = "";
  root = document.createElement("div");
  root.tabIndex = -1;
  document.body.append(root);
});

describe("focus", () => {
  it("lists what the keyboard can reach, and the first field to type in", () => {
    root.append(
      Object.assign(document.createElement("button"), { textContent: "Off", disabled: true }),
      Object.assign(document.createElement("input"), { type: "search" }),
      Object.assign(document.createElement("textarea")),
      Object.assign(document.createElement("button"), { textContent: "On" }),
    );

    expect(focusables(root).map(item => item.tagName)).toEqual(["INPUT", "TEXTAREA", "BUTTON"]);
    expect(firstField(root)?.tagName).toBe("TEXTAREA");
    expect(firstField(document.createElement("div"))).toBeNull();
  });

  it("wraps Tab from the last element to the first, and Shift+Tab back", () => {
    const first = document.createElement("button");
    const middle = document.createElement("button");
    const last = document.createElement("button");

    root.append(first, middle, last);

    last.focus();
    expect(trapTab(root, press("Tab"))).toBe(true);
    expect(document.activeElement).toBe(first);

    expect(trapTab(root, press("Tab", true))).toBe(true);
    expect(document.activeElement).toBe(last);

    middle.focus();
    expect(trapTab(root, press("Tab"))).toBe(false);
    expect(trapTab(root, press("Tab", true))).toBe(false);
  });

  it("brings focus back in from outside, or from the container itself", () => {
    const first = document.createElement("button");
    const last = document.createElement("button");
    const outside = document.createElement("button");

    root.append(first, last);
    document.body.append(outside);

    outside.focus();
    trapTab(root, press("Tab"));
    expect(document.activeElement).toBe(first);

    root.focus();
    trapTab(root, press("Tab", true));
    expect(document.activeElement).toBe(last);
  });

  it("keeps focus on a container with nothing focusable, and ignores other keys", () => {
    const tab = press("Tab");

    expect(trapTab(root, tab)).toBe(true);
    expect(tab.preventDefault).toHaveBeenCalled();
    expect(document.activeElement).toBe(root);

    expect(trapTab(root, press("Enter"))).toBe(false);
  });
});

describe("wrapping Tab", () => {
  it("keeps the browser from moving focus on its own", () => {
    const first = document.createElement("button");
    const last = document.createElement("button");

    root.append(first, last);

    last.focus();

    const forward = press("Tab");

    expect(trapTab(root, forward)).toBe(true);
    expect(forward.preventDefault).toHaveBeenCalledOnce();

    const backward = press("Tab", true);

    expect(trapTab(root, backward)).toBe(true);
    expect(backward.preventDefault).toHaveBeenCalledOnce();
  });
});
