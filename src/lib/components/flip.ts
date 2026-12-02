import type { TransitionConfig } from "svelte/transition";

import { quintOut } from "svelte/easing";
import { crossfade } from "svelte/transition";



/** One half of a crossfade: sends an element away, or receives it. */
export type TFlip = ReturnType<typeof crossfade>[0];

/** How long the morph into the clip detail and back takes, in milliseconds: quick, but still seen. */
export const FLIP_MS = 240;

/** The key of the "new clip" action, which morphs into the empty clip detail. */
// Stryker disable next-line StringLiteral: any key works, as long as both ends of the morph use it.
export const NEW_CLIP_KEY = "new-clip";

/**
 * A crossfade half that does nothing, for components used on their own.
 *
 * @returns A transition without any effect.
 */
export const NO_FLIP: TFlip = () => () => ({});

/**
 * Creates the crossfade that morphs the "new clip" action or a clip's row
 * into the clip detail and back. Without a counterpart (a clip just deleted),
 * the element fades instead.
 *
 * @returns The sending and receiving halves.
 */
export function createFlip(): [TFlip, TFlip] {
  return crossfade({
    duration: FLIP_MS,
    easing: quintOut,
    fallback: (): TransitionConfig => ({ duration: 150, css: t => `opacity: ${t}` }),
  });
}
