import { afterEach, describe, expect, it, vi } from "vitest";

import { OVERLAY_LAYER_MS, OVERLAY_STEP_MS, overlayDelay, prefersReducedMotion, scrollBehavior } from "~/lib/motion";



/**
 * Stands in for the browser's media queries.
 *
 * @param reduce Whether reduced motion is asked for.
 */
function stubMotion(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" }));
}

describe("reduced motion", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("scrolls smoothly by default", () => {
    stubMotion(false);

    expect(prefersReducedMotion()).toBe(false);
    expect(scrollBehavior()).toBe("smooth");
  });

  it("holds dialogs back until their overlay has slid in, layer after layer", () => {
    stubMotion(false);

    expect(OVERLAY_LAYER_MS).toBe(280);
    expect(OVERLAY_STEP_MS).toBe(50);
    expect(overlayDelay()).toBe(380);
  });

  it("jumps when reduced motion is asked for", () => {
    stubMotion(true);

    expect(prefersReducedMotion()).toBe(true);
    expect(scrollBehavior()).toBe("auto");
    expect(overlayDelay()).toBe(0);
  });

  it("scrolls smoothly where media queries can't be asked", () => {
    vi.stubGlobal("matchMedia", undefined);

    expect(prefersReducedMotion()).toBe(false);
  });
});
