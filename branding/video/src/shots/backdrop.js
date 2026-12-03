// The sky behind the world: night (the extension's dark canvas, a teal glow at its heart) until the
// drop, when day (its light canvas) opens from the center. A flash and a vignette sit over everything.

import { jump } from "../lib/camera.js";
import { CUES } from "../score.js";



const stage = document.querySelector("#stage");

/**
 * A full-frame layer.
 *
 * @param {string} className Its classes.
 * @param {string} background Its background.
 * @param {boolean} over Over the world, rather than behind it.
 * @returns {HTMLElement} The layer.
 */
function layer(className, background, over = false) {
  const element = document.createElement("div");

  element.className = className;
  element.style.background = background;

  if (over) {
    stage.append(element);
  }
  else {
    stage.prepend(element);
  }

  return element;
}

// Prepended in reverse: day sits over night.
const day = layer("backdrop light", "radial-gradient(ellipse 90% 80% at 50% 42%, #ffffff 0%, var(--canvas) 55%, hsl(var(--color-primary-hsl), 90%) 100%)");
const night = layer("backdrop dark", "radial-gradient(ellipse 70% 60% at 50% 50%, hsl(var(--color-primary-hsl), 13%) 0%, var(--canvas) 60%, hsl(200, 30%, 2%) 100%)");

stage.insertBefore(night, day);

const flash = layer("overlay", "radial-gradient(circle at 50% 50%, rgba(255, 255, 221, 0.95) 0%, rgba(255, 255, 221, 0.5) 7%, rgba(255, 255, 221, 0) 24%)", true);

layer("overlay vignette", "", true);

/** The night's glow, which pulses with the music before the drop. */
export const glow = layer("overlay", "radial-gradient(circle at 50% 50%, rgba(var(--color-primary-rgb), 0.18), transparent 45%)");

night.after(glow);

/**
 * Places the sky on the timeline.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  tl.set(stage, { attr: { class: "stage dark" } }, 0);
  tl.set(flash, { opacity: 0 }, 0);
  tl.set(day, { "--reveal": "0%" }, 0);

  // Day opens from the center on the drop, a soft-edged circle.
  tl.set(stage, { attr: { class: "stage light" } }, CUES.drop);
  tl.to(day, { "--reveal": "150%", "duration": 1.1, "ease": "power3.out" }, CUES.drop);
  jump(tl, flash, CUES.drop, { opacity: 0.55 }, { opacity: 0, duration: 0.7, ease: "power2.out" });
  tl.to(glow, { opacity: 0, duration: 0.3 }, CUES.drop);
}
