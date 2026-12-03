// Shot 12 and the end card: on the last fill, Alt, Shift and C come up one beat at a time and go down
// together; on the closing chord, Clave opens: the logo, the name, the line, the shortcut and the
// address settle in, and hold while the chord rings out.

import { body, camera, jump, move, punch } from "../lib/camera.js";
import { sfx } from "../lib/sound.js";
import { LOGO } from "../lib/tokens.js";
import { headline, rise } from "../lib/type.js";
import { html, keycap } from "../lib/ui.js";
import { bar, CUES, DURATION } from "../score.js";



/** Where the end card is built in the world, away from the product shots. */
const HOME = { x: 0, y: 4000 };

/**
 * Builds the end card.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  const { x, y } = HOME;
  const fill = CUES.lastFill;
  const end = CUES.end;

  // The camera swings down to the end card on the fill.
  move(tl, bar(11, 4) - 0.1, fill - bar(11, 4) + 0.5, { tx: x, ty: y, tz: 0, distance: 1500, rx: 0, ry: 0, rz: 0, aperture: 0, drift: 0.35 }, "glide");
  sfx("whoosh-slow-soft", fill - 0.1, -4);

  // Alt + Shift + C: each key on a beat of the fill, all pressed on its last.
  const labels = ["Alt", "Shift", "C"];
  const keys = labels.map((label, i) => body(keycap(label), { x: x + (i - 1) * 260, y: y + 40, opacity: 0 }));
  const pluses = [0, 1].map(i => body(html(`<div class="plus">+</div>`), { x: x + (i - 0.5) * 260, y: y + 36, opacity: 0 }));

  keys.forEach((key, i) => {
    key.el.classList.add("light");
    jump(tl, key, bar(12, i + 1), { opacity: 1, y: y + 140, scale: 0.8 }, { y: y + 40, scale: 1, duration: 0.45, ease: "settle" });
    sfx("keyboard-letter-soft", bar(12, i + 1), -2);
  });

  pluses.forEach((plus, i) => tl.to(plus, { opacity: 1, duration: 0.3 }, bar(12, i + 2)));

  const press = bar(12, 4) + 0.15;

  for (const key of keys) {
    jump(tl, key, press, { y: y + 52, scale: 0.95 }, { y: y + 40, scale: 1, duration: 0.25, ease: "power2.out" });
  }

  sfx("click-latch-soft", press, -2);

  // The chord: Clave opens. The keys make way and settle under the line.
  const logo = body(html(`<img class="logo" src="${LOGO}" width="220" height="220" alt="">`), { x, y: y - 250, opacity: 0, dof: false });
  const name = body(headline("Clave", { size: 132, weight: 800, className: "light" }), { x, y: y - 55, dof: false });
  const line = body(headline("The only clipboard manager that matters.", { size: 46, weight: 300, className: "light tagline" }), { x, y: y + 52, dof: false });
  const url = body(html(`<div class="url light">clave.ouss.es</div>`), { x, y: y + 345, opacity: 0, dof: false });
  const foot = body(html(`<div class="foot-note light">Free and open source · Chrome · Edge · Firefox</div>`), { x, y: y + 440, opacity: 0, dof: false });

  jump(tl, logo, end, { opacity: 1, scale: 0.6, blur: 8 }, { scale: 1, blur: 0, duration: 0.8, ease: "settle" });
  tl.fromTo(name.el.querySelectorAll(".headline__char"), { yPercent: 90, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: "clave", stagger: 0.04, immediateRender: true }, end + 0.08);
  rise(tl, line.el, end + 0.3, { stagger: 0.035, duration: 0.7 });
  tl.to(keys, { y: y + 200, scale: 0.62, x: i => x + (i - 1) * 165, duration: 0.8, ease: "clave" }, end + 0.1);
  tl.to(pluses, { y: y + 197, scale: 0.62, x: i => x + (i - 0.5) * 165, duration: 0.8, ease: "clave" }, end + 0.1);
  jump(tl, url, end + 0.55, { opacity: 1, y: y + 385, scale: 0.9 }, { y: y + 345, scale: 1, duration: 0.7, ease: "settle" });
  tl.to(foot, { opacity: 1, duration: 0.8, ease: "power1.out" }, end + 0.9);
  punch(tl, end, 6);
  sfx("shimmer-medium-soft", end, -3);
  sfx("pop-medium-in", end + 0.55, -6);

  // Hold, drifting in, then fade out with the chord.
  move(tl, end + 0.2, DURATION - end - 0.2, { distance: 1400 }, "sine.out");

  const black = html(`<div class="overlay fade"></div>`);

  document.querySelector("#stage").append(black);
  tl.set(black, { opacity: 0 }, 0);
  tl.to(black, { opacity: 1, duration: 0.6, ease: "power1.in" }, DURATION - 0.6);

  void camera;
}
