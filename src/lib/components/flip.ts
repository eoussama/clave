import type { CrossfadeParams, TransitionConfig } from "svelte/transition";

import { quintOut } from "svelte/easing";
import { crossfade } from "svelte/transition";



/** One half of a crossfade: sends an element away, or receives it. */
export type TFlip = ReturnType<typeof crossfade>[0];

/** How long the morph into the clip detail and back takes, in milliseconds: quick, but still seen. */
export const FLIP_MS = 240;

const FADE_MS = 150;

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
 * Fades what has nothing to morph with: in once its delay is over, out at once.
 *
 * @param _node The element.
 * @param params The crossfade parameters, with the delay.
 * @param intro Whether the element comes in.
 * @returns The fade.
 */
function fade(_node: Element, params: CrossfadeParams, intro: boolean): TransitionConfig {
  return { delay: intro ? params.delay : 0, duration: FADE_MS, css: t => `opacity: ${t}` };
}

/**
 * How a dialog comes in when nothing opened it to morph from: a fade, after its delay.
 *
 * @param node The dialog.
 * @param params The crossfade parameters, with the delay.
 * @returns The fade, once the dialog is in place.
 */
export const FADE_IN: TFlip = (node, params) => () => fade(node, params, true);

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
    fallback: fade,
  });
}
