import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { OVERLAY_IN_MS, OVERLAY_LAYER_MS, OVERLAY_STEP_MS, prefersReducedMotion, scrollBehavior, springOut } from "~/lib/motion";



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
    expect(OVERLAY_LAYER_MS).toBe(280);
    expect(OVERLAY_STEP_MS).toBe(50);
    expect(OVERLAY_IN_MS).toBe(380);
  });

  it("jumps when reduced motion is asked for", () => {
    stubMotion(true);

    expect(prefersReducedMotion()).toBe(true);
    expect(scrollBehavior()).toBe("auto");
  });

  it("scrolls smoothly where media queries can't be asked", () => {
    vi.stubGlobal("matchMedia", undefined);

    expect(prefersReducedMotion()).toBe(false);
  });
});

describe("the spring", () => {
  it("starts still, swings a little past the mark, and comes to rest on it", () => {
    expect(springOut(0)).toBe(0);
    expect(springOut(1)).toBe(1);
    expect(springOut(2)).toBe(1);

    const samples = Array.from({ length: 101 }, (_, at) => springOut(at / 100));
    const peak = Math.max(...samples);

    expect(peak).toBeGreaterThan(1.08);
    expect(peak).toBeLessThan(1.09);
    expect(samples.indexOf(peak)).toBe(24);
    expect(Math.abs(springOut(0.75) - 1)).toBeLessThan(0.002);
  });

  it("is the curve the styles use", () => {
    const styles = readFileSync(resolve(import.meta.dirname, "../../src/style/reset/_motion.scss"), "utf8");
    const points = /--ease-spring: linear\(([^)]+)\)/u.exec(styles)![1]!.split(",").map(Number);

    expect(points).toEqual(Array.from({ length: 21 }, (_, at) => Number(springOut(at / 20).toFixed(3))));
  });
});
