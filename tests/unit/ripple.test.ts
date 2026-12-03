// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { farthestCorner, ripple } from "~/lib/actions/ripple";



beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * Presses an element at a point.
 *
 * @param node The element.
 * @param x The point's x.
 * @param y The point's y.
 */
function press(node: HTMLElement, x: number, y: number): void {
  node.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y }));
}

describe("ripple", () => {
  it("reaches the corner farthest from the press", () => {
    expect(farthestCorner(0, 0, 30, 40)).toBe(50);
    expect(farthestCorner(30, 40, 30, 40)).toBe(50);
  });

  it("spreads from the press and fades away once released", () => {
    const node = document.createElement("button");

    document.body.append(node);

    const handle = ripple(node, { color: "red" });

    expect(node.hasAttribute("data-ripple")).toBe(true);
    expect(node.style.getPropertyValue("--ripple-color")).toBe("red");

    press(node, 5, 5);

    const wave = node.querySelector<HTMLElement>(".ripple");

    expect(wave).not.toBeNull();

    node.dispatchEvent(new PointerEvent("pointerup"));
    vi.advanceTimersByTime(250);
    expect(wave!.style.opacity).toBe("0");
    vi.advanceTimersByTime(1_000);
    expect(node.querySelector(".ripple")).toBeNull();

    handle?.update?.(undefined);
    expect(node.style.getPropertyValue("--ripple-color")).toBe("");

    handle?.update?.({ disabled: true });
    press(node, 5, 5);
    expect(node.querySelector(".ripple")).toBeNull();

    handle?.destroy?.();
    handle?.update?.({});
    press(node, 5, 5);
    expect(node.querySelector(".ripple")).toBeNull();
  });

  it("works without options", () => {
    const node = document.createElement("div");

    ripple(node, undefined);
    press(node, 0, 0);

    expect(node.querySelector(".ripple")).not.toBeNull();
  });
});

describe("ripple geometry", () => {
  it("measures from the nearer side to the farther one", () => {
    expect(farthestCorner(10, 10, 30, 40)).toBe(Math.hypot(20, 30));
  });

  it("centers the wave on the press, wide enough for the farthest corner", () => {
    const node = document.createElement("button");

    document.body.append(node);
    Object.defineProperty(node, "offsetWidth", { value: 30 });
    Object.defineProperty(node, "offsetHeight", { value: 40 });
    vi.spyOn(node, "getBoundingClientRect").mockReturnValue({ left: 100, top: 50 } as DOMRect);

    ripple(node, {});
    press(node, 110, 60);

    const radius = Math.hypot(20, 30);
    const wave = node.querySelector<HTMLElement>(".ripple")!;

    const px = (value: string): number => {
      expect(value).toMatch(/px$/u);

      return Number.parseFloat(value);
    };

    expect(px(wave.style.left)).toBeCloseTo(10 - radius, 4);
    expect(px(wave.style.top)).toBeCloseTo(10 - radius, 4);
    expect(px(wave.style.width)).toBeCloseTo(radius * 2, 4);
    expect(px(wave.style.height)).toBeCloseTo(radius * 2, 4);
  });

  it("spreads from the press in the element's own pixels when it is drawn scaled", () => {
    const node = document.createElement("button");

    document.body.append(node);
    Object.defineProperty(node, "offsetWidth", { value: 30 });
    Object.defineProperty(node, "offsetHeight", { value: 40 });
    // Drawn twice its size, as zoomed in Storybook's docs.
    vi.spyOn(node, "getBoundingClientRect").mockReturnValue({ left: 100, top: 50, width: 60, height: 80 } as DOMRect);

    ripple(node, {});
    press(node, 120, 70);

    const radius = Math.hypot(20, 30);
    const wave = node.querySelector<HTMLElement>(".ripple")!;

    expect(Number.parseFloat(wave.style.left)).toBeCloseTo(10 - radius, 4);
    expect(Number.parseFloat(wave.style.top)).toBeCloseTo(10 - radius, 4);
    expect(Number.parseFloat(wave.style.width)).toBeCloseTo(radius * 2, 4);
  });

  it("stops listening for the release once released", () => {
    const node = document.createElement("button");

    document.body.append(node);
    ripple(node, {});
    press(node, 5, 5);

    const remove = vi.spyOn(node, "removeEventListener");

    node.dispatchEvent(new PointerEvent("pointerup"));

    expect(remove.mock.calls.map(([name]) => name)).toEqual(["pointerup", "pointerleave", "pointercancel", "dragleave"]);
  });
});
