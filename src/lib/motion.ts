/**
 * Tells whether reduced motion is asked for, so scrolling jumps rather than glides.
 *
 * @returns Whether it is.
 */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** How long each of the three layers of a dialog's overlay takes to slide in, and the step between them, in milliseconds. */
export const OVERLAY_LAYER_MS = 280;
export const OVERLAY_STEP_MS = 50;

/** How long a dialog waits before it comes in: until its overlay has slid in. */
export const OVERLAY_IN_MS = OVERLAY_LAYER_MS + 2 * OVERLAY_STEP_MS;

/** How long a dialog takes to fade out; its overlay waits for it before sliding away. */
export const DIALOG_OUT_MS = 160;

/**
 * How to scroll something into view: smoothly, unless reduced motion is asked for.
 *
 * @returns The scroll behavior.
 */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}
