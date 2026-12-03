// The camera: one continuous move through a 3D world. Things sit at world positions (CSS pixels,
// z toward the viewer); the camera orbits a target at a distance, drifts as if held, and blurs what's
// off its focal plane.
//
// Everything placed in the world is a body: GSAP tweens only its state (a plain object), and one effect
// writes every body's transform, opacity and blur from it after each seek. Nothing else writes those,
// so any frame comes out the same however it was reached.

import { effect } from "./time.js";



/** The lens: the perspective distance, in pixels (about a 40° vertical field of view). */
export const LENS = 1500;

/** The camera's state; tween it on the timeline. */
export const camera = {
  /** What it looks at. */
  tx: 0,
  ty: 0,
  tz: 0,
  /** How far from it: `LENS` shows the plane z = 0 at its own size. */
  distance: LENS,
  /** Orbit around the target, in degrees. */
  rx: 0,
  ry: 0,
  rz: 0,
  /** How much it drifts, as if held: 0 is locked off. */
  drift: 1,
  /** The world z in focus, and how much things blur away from it (pixels of blur per 100 of depth). */
  focus: 0,
  aperture: 0,
  /** A jolt on a hit, in pixels, decaying fast (see `punch`). */
  shake: 0,
};

const stage = document.querySelector("#stage");

/** The world everything is placed in. */
export const world = document.createElement("div");

world.className = "world";
stage.append(world);

/**
 * @typedef {object} TBody
 * @property {HTMLElement} el The element.
 * @property {number} x Position, in world pixels.
 * @property {number} y Position.
 * @property {number} z Depth: toward the viewer is positive.
 * @property {number} rx Rotation around x, in degrees.
 * @property {number} ry Rotation around y.
 * @property {number} rz Rotation around z.
 * @property {number} scale Scale.
 * @property {number} opacity Opacity.
 * @property {number} blur Its own blur, in pixels, on top of the depth of field.
 * @property {number} swirl Turns its position around the world's z axis, in degrees.
 * @property {number} dx A drift added to its position and rotation, tweened apart from its moves
 *   (never tween one property in two overlapping tweens: which wins would depend on how the time
 *   was reached). Also `dy`, `dz`, `drx`, `dry` and `drz`.
 * @property {boolean} dof Whether it blurs off the focal plane.
 */

/** Every body, in the order placed. */
const bodies = [];

/**
 * Places an element in the world, centered on a point. Tween the returned state, never the element.
 *
 * @param {HTMLElement} el The element.
 * @param {Partial<TBody>} state Where and how it starts.
 * @param {HTMLElement} parent What it goes in: the world, or a group.
 * @returns {TBody} Its state.
 */
export function body(el, state = {}, parent = world) {
  const b = { el, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, opacity: 1, blur: 0, swirl: 0, dof: true, dx: 0, dy: 0, dz: 0, drx: 0, dry: 0, drz: 0, ...state };

  el.classList.add("layer");
  parent.append(el);
  bodies.push(b);

  return b;
}

/**
 * A smooth, deterministic wander for the handheld drift: a few incommensurate sines.
 *
 * @param {number} t The time.
 * @param {number} seed Which wander.
 * @returns {number} From about -1 to 1.
 */
export function wander(t, seed) {
  return (Math.sin(t * 0.61 + seed) * 0.5) + (Math.sin(t * 1.13 + seed * 2.7) * 0.3) + (Math.sin(t * 0.27 + seed * 5.1) * 0.2);
}

effect((t) => {
  const d = camera.drift;
  const rx = camera.rx + wander(t, 1) * 0.8 * d;
  const ry = camera.ry + wander(t, 2) * 1.1 * d;
  const rz = camera.rz + wander(t, 3) * 0.2 * d;
  const sx = camera.shake * wander(t * 31, 4);
  const sy = camera.shake * wander(t * 37, 5);

  world.style.transform = `translateZ(${LENS - camera.distance}px) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg) translate3d(${-camera.tx + sx}px, ${-camera.ty + sy}px, ${-camera.tz}px)`;

  for (const b of bodies) {
    const style = b.el.style;

    if (b.opacity <= 0.001) {
      style.visibility = "hidden";

      continue;
    }

    const angle = (b.swirl * Math.PI) / 180;
    const px = b.x + b.dx;
    const py = b.y + b.dy;
    const z = b.z + b.dz;
    const x = px * Math.cos(angle) - py * Math.sin(angle);
    const y = px * Math.sin(angle) + py * Math.cos(angle);
    const blur = b.blur + (b.dof ? (camera.aperture * Math.abs(z - camera.focus)) / 100 : 0);

    style.visibility = "visible";
    style.transform = `translate(-50%, -50%) translate3d(${x}px, ${y}px, ${z}px) rotateZ(${b.rz + b.drz}deg) rotateY(${b.ry + b.dry}deg) rotateX(${b.rx + b.drx}deg) scale(${b.scale})`;
    style.opacity = String(Math.min(1, b.opacity));
    style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
  }
});

/**
 * Moves the camera.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {number} at When, in seconds.
 * @param {number} duration How long.
 * @param {Partial<typeof camera>} to Where to.
 * @param {string} ease The ease.
 */
export function move(tl, at, duration, to, ease = "glide") {
  tl.to(camera, { ...to, duration, ease }, at);
}

/**
 * A jolt: the camera kicks on a hit and settles within a few frames.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {number} at When.
 * @param {number} strength How far, in pixels.
 * @param {number} duration How long it takes to settle: shorter than the gap to the next punch.
 */
export function punch(tl, at, strength = 6, duration = 0.35) {
  jump(tl, camera, at, { shake: strength }, { shake: 0, duration, ease: "power2.out" });
}

/**
 * Jumps to a state, then tweens on from it. Unlike a `fromTo` that renders late, this comes out the
 * same whether the time is reached forward or backward: a tween rewound past its start goes back to
 * its from-values, a set rewound goes back to what was there before.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {object | Array<object>} target What's tweened.
 * @param {number} at When.
 * @param {object} from The state it jumps to.
 * @param {object} to The tween on from there (with its duration and ease).
 */
export function jump(tl, target, at, from, to) {
  tl.set(target, from, at);
  tl.to(target, to, at);
}
