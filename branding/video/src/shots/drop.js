// Shot 2, the drop: in the break, the logo's outline draws itself where everything lost has gone;
// on the drop the real logo lands, day breaks behind it, and "Clave" falls into place, letter by letter.
// On the backbeat, "remembers." answers the cold open's "forgets.".

import { body, jump, move, punch } from "../lib/camera.js";
import { sfx } from "../lib/sound.js";
import { LOGO } from "../lib/tokens.js";
import { headline, rise } from "../lib/type.js";
import { html } from "../lib/ui.js";
import { bar, CUES } from "../score.js";



/** The logo, size on screen, in pixels (the image is 600: never shown larger). */
export const LOGO_SIZE = 300;

/**
 * The logo's outline, traced over `icon.png` (600 × 600): the board, the clip, the C and its stroke.
 * Only seen while it draws itself in the dark; the real logo replaces it on the drop.
 *
 * @returns {HTMLElement} The outline.
 */
function outline() {
  return html(`
    <svg class="logo-lines" viewBox="0 0 600 600" width="${LOGO_SIZE}" height="${LOGO_SIZE}">
      <rect pathLength="1" x="101" y="119" width="398" height="426" rx="72" />
      <path pathLength="1" d="M182 178 V100 a48 48 0 0 1 48 -48 H370 a48 48 0 0 1 48 48 V178" />
      <path pathLength="1" d="M376 281 A 94 94 0 1 0 376 410" />
      <path pathLength="1" d="M223 424 L391 263" />
    </svg>`);
}

/**
 * Builds the drop.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  const drop = CUES.drop;
  // The logo sits where everything spirals in, at the world's center; the name falls in below it.
  const lines = body(outline(), { opacity: 0, dof: false });
  const strokes = [...lines.el.querySelectorAll("rect, path")];
  const logo = body(html(`<img class="logo" src="${LOGO}" width="${LOGO_SIZE}" height="${LOGO_SIZE}" alt="">`), { opacity: 0, dof: false });
  const ring = body(html(`<div class="ring"></div>`), { opacity: 0, dof: false });

  // The outline draws itself as everything spirals in.
  tl.set(lines, { opacity: 1 }, CUES.break + 0.5);
  tl.fromTo(strokes, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.05, ease: "power2.inOut", stagger: 0.12, immediateRender: true }, CUES.break + 0.5);

  // The drop: the real logo lands, the outline gives way to it, a ring of light goes out from it.
  jump(tl, logo, drop, { opacity: 1, scale: 0.78 }, { scale: 1, duration: 0.7, ease: "settle" });
  tl.to(lines, { opacity: 0, scale: 1.08, duration: 0.25, ease: "power2.out" }, drop);
  jump(tl, ring, drop, { opacity: 0.9, scale: 0.7 }, { opacity: 0, scale: 7, duration: 1, ease: "power3.out" });
  punch(tl, drop, 10);
  sfx("boom-hit-soft", drop, -2);
  sfx("shimmer-medium-soft", drop + 0.02, -6);

  // The camera rights itself, then settles down onto the lockup as the name lands.
  move(tl, drop, 1.4, { rz: 0, distance: 1450, aperture: 0.2 }, "clave");
  move(tl, drop + 0.3, 1.4, { ty: 135 }, "clave");

  // "Clave remembers.": the name falls in, letter by letter, under the logo; on the backbeat it makes
  // room and the verb rises beside it.
  const name = headline("Clave", { size: 150, weight: 800, className: "light" });
  const verb = headline("*remembers.*", { size: 150, weight: 300, className: "light" });
  const row = html(`<div class="row"></div>`);

  row.append(name, verb);

  const line = body(row, { y: 270, dof: false });
  // Until the verb comes, the name is centered on its own: half the verb's width (and the gap) over.
  const shift = (verb.offsetWidth + Number.parseFloat(getComputedStyle(row).columnGap)) / 2;

  tl.set(name, { x: shift }, 0);
  tl.fromTo(name.querySelectorAll(".headline__char"), { yPercent: -70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: "settle", stagger: 0.045, immediateRender: true }, drop + 0.04);
  tl.to(name, { x: 0, duration: 0.6, ease: "clave" }, bar(1, 3));
  rise(tl, verb, bar(1, 3), { duration: 0.6 });
  sfx("whoosh-fast-soft", bar(1, 3), -6);

  // The lockup drifts as one; on bar 2's last beat it gives way to the product.
  tl.to([line, logo], { dy: -20, duration: bar(2) - drop - 0.7, ease: "sine.out" }, drop + 0.7);
  tl.to(line, { opacity: 0, blur: 12, duration: 0.4, ease: "power2.in" }, bar(2, 4) - 0.1);
  tl.to(logo, { opacity: 0, scale: 0.4, blur: 6, duration: 0.45, ease: "power2.in" }, bar(2, 4) - 0.1);
}
