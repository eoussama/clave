// Shot 1, the cold open (the intro, before the drop): in the dark, Ctrl+C. A copied link lands in the
// one place the clipboard has, then the next copy knocks it out, and the next, faster and faster, each
// one lost tumbling into the dark. The camera pulls back on a field of everything lost ("Your clipboard
// forgets."), and in the break it all spirals into one point.

import { body, camera, jump, move, punch } from "../lib/camera.js";
import { sfx } from "../lib/sound.js";
import { random } from "../lib/time.js";
import { headline, leave, rise, words } from "../lib/type.js";
import { chip, html, keycap } from "../lib/ui.js";
import { CUES, intro } from "../score.js";



/** What gets copied, in order: one per Ctrl+C. */
const COPIES = [
  { kind: "link", content: "figma.com/file/q3-roadmap" },
  { kind: "email", content: "maya.lopez@studio.io" },
  { kind: "number", content: "+1 415 555 0132" },
  { kind: "password", content: "Tr0ub4dor&3" },
  { kind: "text", content: "Meet at 6:30, corner of 5th & Pine" },
  { kind: "link", content: "github.com/eoussama/clave" },
  { kind: "text", content: "git push origin main" },
  { kind: "number", content: "1Z 999 AA1 01 2345 6784" },
  { kind: "email", content: "billing@acme.co" },
  { kind: "text", content: "Order #48213 ships Friday" },
  { kind: "link", content: "docs.google.com/d/onboarding" },
  { kind: "password", content: "c0rrect-h0rse-battery" },
  { kind: "text", content: "#61A3BA" },
];

/** More of what was lost, already out in the dark: [kind, content]. */
const LOST = [
  ["text", "Flight AF 1022, seat 14C"],
  ["password", "sunflower42"],
  ["text", "4 Rue de la Paix, Paris"],
  ["text", "SELECT * FROM users;"],
  ["text", "Thanks so much! See you Monday"],
  ["text", "npm run build"],
  ["link", "linkedin.com/in/maya-lopez"],
  ["number", "DE89 3704 0044 0532 0130 00"],
  ["text", "ssh deploy@10.0.0.12"],
  ["text", "Dentist Tue 9:15"],
  ["link", "notion.so/team/specs"],
  ["number", "+44 20 7946 0958"],
  ["email", "kevin@northwind.dev"],
  ["text", "Promo code SPRING25"],
  ["number", "2024-0381"],
  ["link", "bit.ly/3xYz9"],
  ["text", "Call me back after 4"],
  ["text", "padding: 0 var(--gap);"],
  ["link", "youtu.be/launch-film"],
  ["number", "40 303 265 045"],
  ["text", "TODO: rotate API keys"],
  ["email", "hello@ouss.es"],
  ["text", "13:45 standup moved"],
  ["text", "Alt+Shift+C"],
  ["text", "rgba(97, 163, 186, 0.4)"],
  ["text", "Booking ref XK7P2Q"],
  ["link", "trello.com/b/launch"],
  ["number", "2,450.00"],
];

/**
 * Builds the cold open.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  const rand = random(7);

  /**
   * What's lost drifts slowly, on its own channels, until the break.
   *
   * @param {import("../lib/camera.js").TBody} lost The lost copy.
   * @param {number} from From when.
   */
  const drift = (lost, from) => {
    tl.to(lost, { dry: (rand() - 0.5) * 30, drz: (rand() - 0.5) * 12, dy: (rand() - 0.5) * 120, duration: CUES.break - from, ease: "sine.inOut" }, from);
  };

  // Each Ctrl+C: two in the first bars, then faster and faster.
  const presses = [
    intro(1, 3),
    intro(2, 1),
    intro(2, 3),
    intro(2, 4),
    intro(3, 1),
    intro(3, 2),
    intro(3, 2.5),
    intro(3, 3),
    intro(3, 3.5),
    intro(3, 4),
    intro(3, 4.25),
    intro(3, 4.5),
    intro(3, 4.75),
  ];
  const pullBack = intro(4, 1);

  // The camera, close in the dark, its depth of field wide open.
  tl.set(camera, { tx: 0, ty: 0, tz: 0, distance: 1500, rx: 0, ry: 0, rz: 0, drift: 1, focus: 0, aperture: 0.9 }, 0);
  move(tl, 0, pullBack, { distance: 1320 }, "sine.inOut");

  // Ctrl + C, under the slot.
  const ctrl = body(keycap("Ctrl"), { x: -95, y: 360, opacity: 0 });
  const plus = body(html(`<div class="plus">+</div>`), { x: 0, y: 356, opacity: 0 });
  const c = body(keycap("C"), { x: 85, y: 360, opacity: 0 });
  const keys = [ctrl, plus, c];

  for (const key of keys) {
    key.el.classList.add("dark");
  }

  tl.to(keys, { opacity: 1, y: i => (i === 1 ? 296 : 300), duration: 0.8, ease: "clave", stagger: 0.06 }, 0.1);

  // The copies, and each press.
  const chips = COPIES.map((copy) => {
    const element = chip(copy);

    element.classList.add("dark");

    return body(element, { opacity: 0 });
  });

  presses.forEach((at, i) => {
    const fast = i >= 4;
    const next = presses[i + 1] ?? pullBack;

    for (const key of [ctrl, c]) {
      jump(tl, key, at - 0.03, { scale: 0.94, y: 308 }, { scale: 1, y: 300, duration: Math.min(0.3, next - at - 0.01), ease: "power2.out" });
    }

    sfx("keyboard-letter-soft", at - 0.03, fast ? -4 : -1);

    // The new copy lands in the slot...
    jump(tl, chips[i], at, { opacity: 1, y: 150, scale: 0.92, blur: 10 }, { y: 0, scale: 1, blur: 0, duration: Math.min(0.45, next - at - 0.01), ease: "settle" });
    sfx("pop-small-in", at, fast ? -8 : -4);

    // ...and knocks the last one out, into the dark, where it keeps drifting.
    if (i > 0) {
      const side = i % 2 === 0 ? -1 : 1;

      tl.to(chips[i - 1], {
        x: side * (520 + rand() * 700),
        y: (rand() - 0.5) * 1100,
        z: -500 - rand() * 2200 - i * 60,
        rx: (rand() - 0.5) * 70,
        ry: (rand() - 0.5) * 80,
        rz: (rand() - 0.5) * 30,
        opacity: 0.6,
        duration: 1.6,
        ease: "expo.out",
      }, at);
      sfx(fast ? "swish-soft" : "whoosh-fast-soft", at + 0.06, fast ? -6 : -3);
      punch(tl, at, fast ? 3 : 5, Math.min(0.35, next - at - 0.01));
      drift(chips[i - 1], at);
    }
  });

  // What was lost before, out in the dark, seen when the camera pulls back.
  const field = LOST.map(([kind, content]) => {
    const element = chip({ kind, content });
    const angle = rand() * Math.PI * 2;
    const radius = 900 + rand() * 2300;

    element.classList.add("dark");

    return body(element, {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius * 0.6,
      z: -400 - rand() * 2600,
      rx: (rand() - 0.5) * 60,
      ry: (rand() - 0.5) * 70,
      rz: (rand() - 0.5) * 30,
      opacity: 0,
    });
  });
  const delays = field.map(() => rand() * 0.6);

  tl.to(field, { opacity: 0.55, duration: 1.2, ease: "power1.out", stagger: i => delays[i] }, intro(3, 1));

  for (const lost of field) {
    drift(lost, intro(3, 1));
  }

  const everything = [...chips, ...field];

  // The words.
  const lines = [
    { text: "Copy *something.*", at: presses[0], out: presses[1] },
    { text: "Copy something *else.*", at: presses[1], out: intro(3, 1) },
    { text: "Copy. Copy. *Copy.*", out: pullBack, beats: [intro(3, 1), intro(3, 2), intro(3, 3)] },
    { text: "Your clipboard *forgets.*", at: pullBack, out: CUES.break },
  ];

  for (const line of lines) {
    const element = headline(line.text, { size: 104, weight: 800, className: "dark" });
    const b = body(element, { y: -290, dof: false });

    if (line.beats) {
      line.beats.forEach((at, i) => rise(tl, [words(element)[i]], at, { duration: 0.45 }));
    }
    else {
      rise(tl, element, line.at, { stagger: 0.08 });
    }

    leave(tl, b, line.out - 0.12, 0.35);
  }

  // The keys sink away as the camera pulls back on the lost field.
  tl.to(keys, { opacity: 0, y: 440, duration: 0.6, ease: "power2.in", stagger: 0.04 }, pullBack + 0.05);
  move(tl, pullBack, 1.6, { distance: 3300, rx: 10, ry: -14, aperture: 0.35 }, "clave");
  sfx("whoosh-slow-soft", pullBack + 0.25, -2);

  // The break: it all spirals into one point, brightening, and the camera dives after it.
  const spin = 1.62;

  tl.to(everything, { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, rx: 0, ry: 0, dry: 0, drz: 0, scale: 0.04, swirl: i => (i % 2 === 0 ? 300 : 200), duration: spin, ease: "power3.in" }, CUES.break);
  tl.to(everything, { opacity: 0.95, duration: 0.8, ease: "power1.in" }, CUES.break);
  tl.to(everything, { opacity: 0, duration: 0.1 }, CUES.break + spin);
  move(tl, CUES.break, CUES.drop - CUES.break, { distance: 1500, rx: 0, ry: 0, rz: -6, aperture: 0.6 }, "power2.in");
  sfx("reverse-whoosh-long-soft", CUES.drop - 0.02, -1);
}
