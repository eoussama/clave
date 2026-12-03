import type { Action } from "svelte/action";



const DURATION_MS = 280;
// The site's --ease, for the Web Animations API.
const EASING = "cubic-bezier(0.2, 0.7, 0.3, 1)";

/**
 * Opens and closes a `<details>` by growing and shrinking it, rather than at
 * once, from a click or the keyboard on its summary. A second toggle midway
 * turns it back from where it is. With reduced motion, it opens and closes at
 * once, as it would on its own. While it closes, it has the `closing` class.
 *
 * @param details The element.
 * @returns The action handle.
 */
export const collapsible: Action<HTMLDetailsElement> = (details) => {
  const summary = details.querySelector("summary");
  let animation: Animation | null = null;

  const animate = (from: number, to: number, done: () => void): void => {
    animation?.cancel();
    animation = details.animate({ height: [`${from}px`, `${to}px`] }, { duration: DURATION_MS, easing: EASING });
    details.style.overflow = "hidden";
    animation.onfinish = () => {
      animation = null;
      details.style.overflow = "";
      done();
    };
  };

  const onClick = (event: MouseEvent): void => {
    if (summary === null || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    event.preventDefault();

    // Where it is now, even midway.
    const from = details.getBoundingClientRect().height;
    const closing = details.open && !details.classList.contains("closing");

    if (closing) {
      const borders = details.offsetHeight - details.clientHeight;

      details.classList.add("closing");
      animate(from, summary.offsetHeight + borders, () => {
        details.open = false;
        details.classList.remove("closing");
      });

      return;
    }

    // Opening, or back from closing: open it to know its full height, then grow to it.
    animation?.cancel();
    details.classList.remove("closing");
    details.open = true;
    animate(from, details.getBoundingClientRect().height, () => {});
  };

  summary?.addEventListener("click", onClick);

  return {
    destroy() {
      animation?.cancel();
      summary?.removeEventListener("click", onClick);
    },
  };
};
