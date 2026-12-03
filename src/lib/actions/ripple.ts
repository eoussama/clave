import type { Action } from "svelte/action";



export type TRippleOptions = {
  /** No ripple while true. */
  disabled?: boolean;
  /** Any CSS color; defaults to a light shade of the text color. */
  color?: string;
};

/** How long a ripple stays before it is removed, in milliseconds. */
const RIPPLE_MS = 1_000;

const RELEASE_EVENTS = ["pointerup", "pointerleave", "pointercancel", "dragleave"] as const;

/**
 * Distance from a point to the element's farthest corner, so the ripple covers it all.
 *
 * @param x The point, from the element's left edge.
 * @param y The point, from the element's top edge.
 * @param width The element's width.
 * @param height The element's height.
 * @returns The radius.
 */
export function farthestCorner(x: number, y: number, width: number, height: number): number {
  // Stryker disable next-line EqualityOperator: from the middle, both sides are the same distance.
  return Math.hypot(x > width / 2 ? x : width - x, y > height / 2 ? y : height - y);
}

/**
 * Spreads a ripple from where the element is pressed, then fades it out once released.
 * Styled by `[data-ripple] .ripple` in `style/utils/_ripple.scss`.
 *
 * @param node The element.
 * @param initial The options.
 * @returns The action handle.
 */
export const ripple: Action<HTMLElement, TRippleOptions | undefined> = (node, initial) => {
  let options = initial ?? {};

  const apply = (): void => {
    node.toggleAttribute("data-ripple", true);

    if (options.color === undefined) {
      node.style.removeProperty("--ripple-color");
    }
    else {
      node.style.setProperty("--ripple-color", options.color);
    }
  };

  const press = (event: PointerEvent): void => {
    if (options.disabled === true) {
      return;
    }

    const rect = node.getBoundingClientRect();
    // Drawn scaled (zoomed, or in a scaled ancestor), the screen's pixels aren't the element's own.
    const scale = rect.width / node.offsetWidth || 1;
    const x = (event.clientX - rect.left) / scale;
    const y = (event.clientY - rect.top) / scale;
    const radius = farthestCorner(x, y, node.offsetWidth, node.offsetHeight);
    const wave = document.createElement("span");

    wave.className = "ripple";
    wave.style.left = `${x - radius}px`;
    wave.style.top = `${y - radius}px`;
    wave.style.width = `${radius * 2}px`;
    wave.style.height = `${radius * 2}px`;
    node.append(wave);

    const release = (): void => {
      for (const name of RELEASE_EVENTS) {
        node.removeEventListener(name, release);
      }

      setTimeout(() => wave.style.setProperty("opacity", "0"), RIPPLE_MS / 4);
      setTimeout(() => wave.remove(), RIPPLE_MS);
    };

    for (const name of RELEASE_EVENTS) {
      node.addEventListener(name, release);
    }
  };

  apply();
  node.addEventListener("pointerdown", press);

  return {
    update: (next) => {
      options = next ?? {};
      apply();
    },
    destroy: () => node.removeEventListener("pointerdown", press),
  };
};
