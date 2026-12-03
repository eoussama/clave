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

// How fast a spring's swing dies down, and how fast it swings: about 8% past the mark,
// and at rest by three quarters of the way.
const SPRING_DAMPING = 9;
const SPRING_FREQUENCY = 10;

/**
 * Eases like a spring letting go: quickly there, a little past the mark, then back to rest.
 * The same curve is `--ease-spring` in the styles (src/style/reset/_motion.scss).
 *
 * @param t How far along, from 0 to 1.
 * @returns How far moved, from 0 to 1 (a little over 1 on the way).
 */
export function springOut(t: number): number {
  const swing = (at: number): number => 1 - Math.exp(-SPRING_DAMPING * at) * Math.cos(SPRING_FREQUENCY * at);

  return t >= 1 ? 1 : swing(t) / swing(1);
}

/**
 * How to scroll something into view: smoothly, unless reduced motion is asked for.
 *
 * @returns The scroll behavior.
 */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}
