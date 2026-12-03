import type { Action } from "svelte/action";



/** How far into the content the fade reaches, in pixels. */
export const SCROLL_FADE_PX = 24;

// What the keyboard can reach inside an element.
const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])";

/**
 * Fades the top and bottom of a scrolling element where there is more to
 * scroll to, rather than cutting the content off. Sets `--fade-top` and
 * `--fade-bottom` for the mask its style draws with them. While it scrolls
 * with nothing in it the keyboard can reach, it takes focus itself, so the
 * keyboard can still scroll it.
 *
 * @param node The scrolling element.
 * @returns The action handle.
 */
export const scrollFade: Action<HTMLElement> = (node) => {
  const update = (): void => {
    // A pixel of slack at the bottom: scroll positions can be fractions.
    const above = node.scrollTop > 0;
    const below = node.scrollTop + node.clientHeight < node.scrollHeight - 1;

    node.style.setProperty("--fade-top", above ? `${SCROLL_FADE_PX}px` : "0px");
    node.style.setProperty("--fade-bottom", below ? `${SCROLL_FADE_PX}px` : "0px");

    if (node.scrollHeight > node.clientHeight + 1 && node.querySelector(FOCUSABLE) === null) {
      node.tabIndex = 0;
    }
    else {
      node.removeAttribute("tabindex");
    }
  };

  // The content can grow or shrink without a scroll (a message shown, a field added), and so can the element.
  const resizes = new ResizeObserver(update);
  const mutations = new MutationObserver(update);

  resizes.observe(node);
  mutations.observe(node, { childList: true, subtree: true, characterData: true });
  // Stryker disable next-line ObjectLiteral,BooleanLiteral: passive only tells the browser the listener never holds up a scroll.
  node.addEventListener("scroll", update, { passive: true });
  update();

  return {
    destroy() {
      resizes.disconnect();
      mutations.disconnect();
      node.removeEventListener("scroll", update);
    },
  };
};
