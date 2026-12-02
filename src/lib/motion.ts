/**
 * Tells whether reduced motion is asked for, so scrolling jumps rather than glides.
 *
 * @returns Whether it is.
 */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * How to scroll something into view: smoothly, unless reduced motion is asked for.
 *
 * @returns The scroll behavior.
 */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}
