import type { AnimationConfig, FlipParams } from "svelte/animate";
import type { CrossfadeParams, FadeParams, FlyParams, SlideParams, TransitionConfig } from "svelte/transition";

import { flip as svelteFlip } from "svelte/animate";
import { crossfade as svelteCrossfade, fade as svelteFade, fly as svelteFly, slide as svelteSlide } from "svelte/transition";

import { prefersReducedMotion } from "../motion";



// Svelte runs its transitions as Web Animations, which the reduced-motion style rule can't reach, so
// the components take theirs from here: the same transitions, ended at once when reduced motion is asked for.

type TCrossfade = ReturnType<typeof svelteCrossfade>;

type TCrossfadeOptions = CrossfadeParams & {
  fallback?: (node: Element, params: CrossfadeParams, intro: boolean) => TransitionConfig;
};

/**
 * Takes the wait and the length out of a transition when reduced motion is asked for.
 *
 * @param params The transition's parameters.
 * @returns The parameters to use.
 */
export function still<T extends { delay?: number; duration?: unknown }>(params: T): T {
  return prefersReducedMotion() ? { ...params, delay: 0, duration: 0 } : params;
}

/**
 * Svelte's fade, ended at once under reduced motion.
 *
 * @param node The element.
 * @param params The fade's parameters.
 * @returns The transition.
 */
export function fade(node: Element, params: FadeParams = {}): TransitionConfig {
  return svelteFade(node, still(params));
}

/**
 * Svelte's fly, ended at once under reduced motion.
 *
 * @param node The element.
 * @param params The fly's parameters.
 * @returns The transition.
 */
export function fly(node: Element, params: FlyParams = {}): TransitionConfig {
  return svelteFly(node, still(params));
}

/**
 * Svelte's slide, ended at once under reduced motion.
 *
 * @param node The element.
 * @param params The slide's parameters.
 * @returns The transition.
 */
export function slide(node: Element, params: SlideParams = {}): TransitionConfig {
  return svelteSlide(node, still(params));
}

/**
 * Svelte's flip, for rows moving to their new spots, ended at once under reduced motion.
 *
 * @param node The element.
 * @param positions Where it was and where it goes.
 * @param positions.from Where it was.
 * @param positions.to Where it goes.
 * @param params The flip's parameters.
 * @returns The animation.
 */
export function flip(node: Element, positions: { from: DOMRect; to: DOMRect }, params: FlipParams = {}): AnimationConfig {
  return svelteFlip(node, positions, still(params));
}

/**
 * Svelte's crossfade, ended at once under reduced motion, its fallback too.
 *
 * @param options The crossfade's defaults and fallback.
 * @param options.fallback How an element with no counterpart comes in or goes out.
 * @returns The sending and receiving halves.
 */
export function crossfade({ fallback, ...defaults }: TCrossfadeOptions): TCrossfade {
  const [send, receive] = svelteCrossfade({
    ...defaults,
    fallback: fallback === undefined ? undefined : (node, params, intro) => still(fallback(node, params, intro)),
  });

  return [(node, params) => send(node, still(params)), (node, params) => receive(node, still(params))];
}
