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
