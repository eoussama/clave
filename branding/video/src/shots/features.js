// Shots 3 to 11, the product, one bar each (DRAFT: placeholders until the UI is final). Each set is the
// popup posed in space with its line of copy; the camera winds up on the quiet fourth beat and lands on
// the next downbeat. The final shots replace these sets one by one (see README.md, "Storyboard").

import { body, camera, jump, move } from "../lib/camera.js";
import { sfx } from "../lib/sound.js";
import { LOGO } from "../lib/tokens.js";
import { headline, leave, rise } from "../lib/type.js";
import { html, popup } from "../lib/ui.js";
import { bar } from "../score.js";



/** The clips the popup shows in the draft. */
const CLIPS = [
  { kind: "link", title: "Roadmap", tags: ["work"], content: "figma.com/file/q3-roadmap", age: "2m" },
  { kind: "email", content: "maya.lopez@studio.io", age: "8m" },
  { kind: "locked", title: "Bank", tags: ["personal"], content: "••••••••••••", age: "1h" },
  { kind: "number", title: "Tracking", content: "1Z 999 AA1 01 2345 6784", age: "3h" },
  { kind: "text", title: "Address", tags: ["home"], content: "4 Rue de la Paix, Paris", age: "1d" },
  { kind: "link", content: "github.com/eoussama/clave", age: "2d" },
];

/** The shots: on which bar, their line, and what the final version shows (see README.md). */
export const SHOTS = [
  { bar: 3, line: "Save anything. *Right-click.*", needs: "Save as Clip from a page's right-click menu" },
  { bar: 4, line: "Lock what's *sensitive.*", needs: "Password field saved as sensitive, PIN, encryption" },
  { bar: 5, line: "Find it in *a keystroke.*", needs: "Search filtering the list as it's typed" },
  { bar: 6, line: "Pin it. Sort it. *Drag it.*", needs: "Pin to top, sort menu, drag-and-drop" },
  { bar: 7, line: "Paste it *anywhere.*", needs: "Right-click menu on a clip; paste into a page" },
  { bar: 8, line: "Snippets that *fill themselves.*", needs: "Snippet with fill-in fields" },
  { bar: 9, line: "Every device. *No account.*", needs: "Sync through the browser; QR code to a phone" },
  { bar: 10, line: "Light, dark, *your language.*", needs: "Theme flip; translations; address-bar search" },
  { bar: 11, line: "And *so much more.*", needs: "Multi-select, undo, no duplicates, expiry, backups" },
];

/** How far apart the sets are, in world pixels. */
const SPACING = 2600;

/**
 * Builds the draft product shots.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  SHOTS.forEach((shot, i) => {
    const x = (i + 1) * SPACING;
    const side = i % 2 === 0 ? 1 : -1;
    const start = bar(shot.bar);
    const end = bar(shot.bar + 1);
    const card = popup({ clips: CLIPS, logo: LOGO });
    const ui = body(card, { x: x + side * 470, y: 30, ry: side * -18, rx: 4, opacity: 0 });
    const words = headline(shot.line, { size: 72, weight: 800, className: "light" });
    const copy = body(words, { x: x - side * 430, y: -40, dof: false });
    const note = body(html(`<div class="draft-note light">DRAFT · ${shot.needs}</div>`), { x: x - side * 430, y: 120, opacity: 0, dof: false });

    // The camera glides over on the quiet fourth beat before, and lands on the downbeat.
    move(tl, bar(shot.bar - 1, 4) - 0.1, start - bar(shot.bar - 1, 4) + 0.35, { tx: x, ty: 0, tz: 0, distance: 1650, rx: 0, ry: side * 6, rz: 0, aperture: 0.25 }, "glide");
    sfx("whoosh-medium-soft", start - 0.15, -5);

    jump(tl, ui, start - 0.6, { opacity: 1, z: -600, ry: side * -40 }, { z: 0, ry: side * -18, duration: 0.9, ease: "clave" });
    rise(tl, words, start, { stagger: 0.07 });
    tl.to(note, { opacity: 1, duration: 0.3 }, start + 0.3);
    leave(tl, copy, end - 0.2, 0.3);
    tl.to(note, { opacity: 0, duration: 0.2 }, end - 0.2);
    tl.to(ui, { opacity: 0, duration: 0.3 }, end + 0.2);
  });

  // The camera starts the product shots from the drop's lockup.
  tl.set(camera, { drift: 0.6 }, bar(2, 4));
}
