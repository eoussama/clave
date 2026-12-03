// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SCROLL_FADE_PX, scrollFade } from "~/lib/actions/scroll-fade";



type TMetrics = { scrollTop: number; clientHeight: number; scrollHeight: number };

let resized: Array<() => void> = [];
let observed: Array<Element> = [];
const disconnect = vi.fn();

beforeEach(() => {
  resized = [];
  observed = [];
  vi.stubGlobal("ResizeObserver", class {
    /**
     * Keeps the callback, to call it as a resize would.
     *
     * @param callback Called on a resize.
     */
    constructor(callback: () => void) {
      resized.push(callback);
    }

    /**
     * Notes what is watched.
     *
     * @param target The element.
     */
    observe(target: Element): void {
      observed.push(target);
    }

    disconnect(): void {
      disconnect();
    }
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  disconnect.mockReset();
});

/**
 * Creates a scrolling element with the given measures, changeable later.
 *
 * @param metrics Where it is scrolled to, how tall it is, and how tall its content is.
 * @returns The element and its measures.
 */
function scroller(metrics: TMetrics): { node: HTMLElement; metrics: TMetrics } {
  const node = document.createElement("div");

  for (const key of ["scrollTop", "clientHeight", "scrollHeight"] as const) {
    Object.defineProperty(node, key, { get: () => metrics[key] });
  }

  document.body.append(node);

  return { node, metrics };
}

/**
 * Reads the fades set on an element.
 *
 * @param node The element.
 * @returns The top and bottom fades.
 */
function fades(node: HTMLElement): [string, string] {
  return [node.style.getPropertyValue("--fade-top"), node.style.getPropertyValue("--fade-bottom")];
}

const FADE = `${SCROLL_FADE_PX}px`;

describe("scroll fade", () => {
  it("fades nothing when everything fits", () => {
    const { node } = scroller({ scrollTop: 0, clientHeight: 100, scrollHeight: 100 });

    scrollFade(node);

    expect(fades(node)).toEqual(["0px", "0px"]);
  });

  it("takes focus while it scrolls with nothing in it the keyboard can reach", () => {
    const { node, metrics } = scroller({ scrollTop: 0, clientHeight: 100, scrollHeight: 300 });

    scrollFade(node);
    expect(node.getAttribute("tabindex")).toBe("0");

    // A button inside does: the area needn't.
    node.append(document.createElement("button"));
    node.dispatchEvent(new Event("scroll"));
    expect(node.hasAttribute("tabindex")).toBe(false);

    // Nothing to scroll: nothing to reach either.
    node.replaceChildren();
    metrics.scrollHeight = 101;
    node.dispatchEvent(new Event("scroll"));
    expect(node.hasAttribute("tabindex")).toBe(false);

    metrics.scrollHeight = 102;
    node.dispatchEvent(new Event("scroll"));
    expect(node.getAttribute("tabindex")).toBe("0");
  });

  it("fades the bottom at the top, both edges in the middle, and the top at the bottom", () => {
    const { node, metrics } = scroller({ scrollTop: 0, clientHeight: 100, scrollHeight: 300 });

    scrollFade(node);
    expect(fades(node)).toEqual(["0px", FADE]);

    metrics.scrollTop = 1;
    node.dispatchEvent(new Event("scroll"));
    expect(fades(node)).toEqual([FADE, FADE]);

    // Within a pixel of the end counts as the end: scroll positions can be fractions.
    metrics.scrollTop = 199;
    node.dispatchEvent(new Event("scroll"));
    expect(fades(node)).toEqual([FADE, "0px"]);

    metrics.scrollTop = 198;
    node.dispatchEvent(new Event("scroll"));
    expect(fades(node)).toEqual([FADE, FADE]);
  });

  it("follows the content as it grows, and the element as it resizes", async () => {
    const { node, metrics } = scroller({ scrollTop: 0, clientHeight: 100, scrollHeight: 100 });
    const section = document.createElement("section");
    const text = document.createTextNode("Short");

    section.append(text);
    node.append(section);
    scrollFade(node);
    expect(observed).toEqual([node]);

    // A field added deep inside.
    metrics.scrollHeight = 200;
    section.append(document.createElement("p"));
    await vi.waitFor(() => expect(fades(node)).toEqual(["0px", FADE]));

    // Text that changes, and no longer overflows.
    metrics.scrollHeight = 100;
    text.data = "Shorter";
    await vi.waitFor(() => expect(fades(node)).toEqual(["0px", "0px"]));

    metrics.scrollHeight = 200;
    metrics.clientHeight = 200;
    resized.forEach(callback => callback());
    expect(fades(node)).toEqual(["0px", "0px"]);
  });

  it("stops following once gone", async () => {
    const { node, metrics } = scroller({ scrollTop: 0, clientHeight: 100, scrollHeight: 100 });
    const handle = scrollFade(node);

    handle?.destroy?.();
    expect(disconnect).toHaveBeenCalled();

    metrics.scrollHeight = 300;
    node.dispatchEvent(new Event("scroll"));
    node.append(document.createElement("p"));
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(fades(node)).toEqual(["0px", "0px"]);
  });
});
