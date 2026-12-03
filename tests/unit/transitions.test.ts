// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { crossfade, fade, flip, fly, slide, still } from "~/lib/components/transitions";



/**
 * Stands in for the browser's media queries.
 *
 * @param reduce Whether reduced motion is asked for.
 */
function stubMotion(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" }));
}

/**
 * Creates an element on the page.
 *
 * @returns The element.
 */
function element(): HTMLElement {
  const node = document.createElement("div");

  document.body.append(node);

  return node;
}

describe("transitions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps their timing by default", () => {
    stubMotion(false);

    expect(still({ delay: 50, duration: 200, x: 5 })).toEqual({ delay: 50, duration: 200, x: 5 });
    expect(fade(element(), { delay: 50, duration: 200 })).toMatchObject({ delay: 50, duration: 200 });
    expect(fly(element(), { delay: 50, duration: 200, x: 5 })).toMatchObject({ delay: 50, duration: 200 });
    expect(slide(element(), { delay: 50, duration: 200 })).toMatchObject({ delay: 50, duration: 200 });
    expect(fade(element())).toMatchObject({ delay: 0 });
    expect(fly(element())).toMatchObject({ delay: 0 });
    expect(slide(element())).toMatchObject({ delay: 0 });
  });

  it("ends them at once when reduced motion is asked for", () => {
    stubMotion(true);

    expect(still({ delay: 50, duration: 200, x: 5 })).toEqual({ delay: 0, duration: 0, x: 5 });
    expect(fade(element(), { delay: 50, duration: 200 })).toMatchObject({ delay: 0, duration: 0 });
    expect(fly(element(), { delay: 50, duration: 200, x: 5 })).toMatchObject({ delay: 0, duration: 0 });
    expect(slide(element(), { delay: 50, duration: 200 })).toMatchObject({ delay: 0, duration: 0 });
  });

  it("morphs, and fades what has no counterpart, in time or at once", () => {
    for (const reduce of [false, true]) {
      stubMotion(reduce);

      const [send, receive] = crossfade({ duration: 240, fallback: () => ({ delay: 10, duration: 150 }) });
      const outro = send(element(), { key: "pair", delay: 30 });
      const intro = receive(element(), { key: "pair", delay: 30 });

      expect(intro()).toMatchObject(reduce ? { delay: 0, duration: 0 } : { delay: 30, duration: 240 });
      expect(outro()).toMatchObject(reduce ? { delay: 0, duration: 0 } : { delay: 30, duration: 240 });
      expect(send(element(), { key: "alone" })()).toMatchObject(reduce ? { delay: 0, duration: 0 } : { delay: 10, duration: 150 });
    }
  });

  it("moves rows to their new spots in time, or at once", () => {
    const from = { left: 0, top: 0, width: 10, height: 10 } as DOMRect;
    const to = { left: 0, top: 50, width: 10, height: 10 } as DOMRect;

    for (const reduce of [false, true]) {
      stubMotion(reduce);
      expect(flip(element(), { from, to }, { duration: 200 }).duration).toBe(reduce ? 0 : 200);
    }

    stubMotion(false);
    expect(flip(element(), { from, to })).toHaveProperty("css");
  });

  it("does without a fallback", () => {
    stubMotion(false);

    const [send] = crossfade({ duration: 240 });

    expect(send(element(), { key: "alone" })()).toBeUndefined();
  });
});
