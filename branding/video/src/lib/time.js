// Everything on screen is a pure function of the time, so any frame can be rendered alone, in any
// order, by any worker. GSAP tweens are seeked; anything GSAP doesn't drive (text being typed,
// depth of field, particles) is an effect: a function of the time run after every seek, in order.

import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase.js";



gsap.registerPlugin(CustomEase);

// A tween first rendered during a seek would otherwise hold back writing its values until GSAP's next
// tick ("lazy" rendering), after the frame is captured.
gsap.defaults({ lazy: false });
// Moves as 2D transforms: a 3D one promotes its element to a layer of its own, which Chromium may
// rasterize a pixel apart depending on what it drew before, and frames must not depend on that.
gsap.config({ force3D: false });

/** The master timeline, never played, only seeked. */
export const timeline = gsap.timeline({ paused: true, defaults: { ease: "clave", lazy: false } });

/** The effects, run in order after each seek. */
const effects = [];

/**
 * Adds an effect: a function of the time, in seconds, run after the timeline is seeked.
 *
 * @param {(t: number) => void} fn The effect.
 */
export function effect(fn) {
  effects.push(fn);
}

/**
 * Shows the picture at a time.
 *
 * @param {number} t Seconds into the trailer.
 */
export function seek(t) {
  timeline.seek(t, true);

  for (const fn of effects) {
    fn(t);
  }
}

// The motion language's eases. Things arrive fast and settle slowly; nothing moves linearly but drifts.
/** Arrivals: a long, soft landing. */
CustomEase.create("clave", "M0,0 C0.16,1 0.3,1 1,1");
/** UI landing in place, with the slightest overshoot. */
CustomEase.create("settle", "M0,0 C0.2,0.9 0.25,1.04 0.5,1.02 0.72,1 0.86,1 1,1");
/** Camera moves between sets: a slow start, a long glide in. */
CustomEase.create("glide", "M0,0 C0.6,0 0.12,1 1,1");
/** A wind-up: pulls back before it goes. */
CustomEase.create("windup", "M0,0 C0.36,0 0.66,-0.36 1,1");
/** A hit: almost all of the move in the first frames. */
CustomEase.create("hit", "M0,0 C0.05,0.9 0.1,1 1,1");

/**
 * The extension's spring (src/lib/motion.ts, springOut): quickly there, a little past the mark, then
 * back to rest. Dragged clips move on it.
 *
 * @param {number} t How far, from 0 to 1.
 * @returns {number} Where it is.
 */
export function spring(t) {
  const swing = at => 1 - Math.exp(-9 * at) * Math.cos(10 * at);

  return t >= 1 ? 1 : swing(t) / swing(1);
}

/**
 * How far through a span a time is, eased.
 *
 * @param {number} t The time.
 * @param {number} from The span's start.
 * @param {number} to Its end.
 * @param {string | ((p: number) => number)} ease An ease name or function.
 * @returns {number} From 0 to 1.
 */
export function progress(t, from, to, ease = "none") {
  const p = Math.min(1, Math.max(0, (t - from) / (to - from)));
  const fn = typeof ease === "function" ? ease : gsap.parseEase(ease);

  return fn(p);
}

/**
 * Linear interpolation.
 *
 * @param {number} a From.
 * @param {number} b To.
 * @param {number} p How far, from 0 to 1.
 * @returns {number} The value.
 */
export function mix(a, b, p) {
  return a + (b - a) * p;
}

/**
 * A seeded random number generator (mulberry32), so "random" layouts are the same on every frame.
 *
 * @param {number} seed The seed.
 * @returns {() => number} Numbers from 0 to 1.
 */
export function random(seed) {
  let a = seed >>> 0;

  return () => {
    a = (a + 0x6D2B79F5) >>> 0;

    let t = a;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
