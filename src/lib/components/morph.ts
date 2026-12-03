import { prefersReducedMotion } from "../motion";



/** Where a text lands in a dialog: its heading, or its title or content field. */
export type TMorphSlot = "heading" | "title" | "content";

/** What a dialog grows out of, and the texts in it that travel to their places in the dialog. */
export type TMorphFrom = {
  /** What steps aside while the dialog is open, and whose box the dialog grows out of. */
  element: HTMLElement;
  /** Whose look the dialog's surface starts with, when not the element's own. */
  surface?: HTMLElement;
  texts: Partial<Record<TMorphSlot, HTMLElement>>;
};

/** A box on the screen. */
export type TBox = { left: number; top: number; width: number; height: number };

/**
 * Where fixed elements are laid out: the viewport, unless an ancestor is transformed, contained or
 * zoomed (a Storybook docs block is), which moves their origin and scales their pixels.
 */
export type TFrame = { left: number; top: number; scale: number };

/** What a text looks like: the styles a stand-in copies. */
type TTextLook = Record<(typeof TEXT_STYLES)[number], string>;

/** How long the morph takes, in milliseconds. */
export const MORPH_MS = 320;

const EASING = "cubic-bezier(0.2, 0, 0, 1)";

/** Where each text lands in the dialog. */
const TARGETS: Record<TMorphSlot, string> = {
  heading: ".modal__title",
  title: "[name='title']",
  content: "[name='content']",
};

const TEXT_STYLES = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "textTransform", "color"] as const;

const SURFACE_STYLES = ["borderRadius", "borderWidth", "boxShadow"] as const;

/**
 * The box of an element on the screen.
 *
 * @param element The element.
 * @returns Its box.
 */
function boxOf(element: Element): TBox {
  const { left, top, width, height } = element.getBoundingClientRect();

  return { left, top, width, height };
}

/**
 * Reads a length in pixels; one that isn't set counts as none.
 *
 * @param length A computed length.
 * @returns The pixels.
 */
function px(length: string): number {
  return Number.parseFloat(length) || 0;
}

/**
 * Where a field's text sits: inside its borders and padding.
 *
 * @param box The field's box.
 * @param style The field's computed style.
 * @returns The box of its text.
 */
export function contentBox(box: TBox, style: Pick<CSSStyleDeclaration, "borderLeftWidth" | "borderRightWidth" | "borderTopWidth" | "borderBottomWidth" | "paddingLeft" | "paddingRight" | "paddingTop" | "paddingBottom">): TBox {
  const left = px(style.borderLeftWidth) + px(style.paddingLeft);
  const right = px(style.borderRightWidth) + px(style.paddingRight);
  const top = px(style.borderTopWidth) + px(style.paddingTop);
  const bottom = px(style.borderBottomWidth) + px(style.paddingBottom);

  return { left: box.left + left, top: box.top + top, width: Math.max(0, box.width - left - right), height: Math.max(0, box.height - top - bottom) };
}

/**
 * Tells whether two boxes overlap.
 *
 * @param a A box.
 * @param b Another box.
 * @returns Whether they do.
 */
export function overlaps(a: TBox, b: TBox): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
}

/**
 * Tells whether a color is fully see-through.
 *
 * @param color A computed color.
 * @returns Whether it is.
 */
export function isClear(color: string): boolean {
  return color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color);
}

/**
 * Tells whether an element is on the page to morph back into: there, not on its way out, and drawn.
 *
 * @param element The element.
 * @returns Whether it is.
 */
export function isShown(element: HTMLElement): boolean {
  return element.isConnected && element.closest("[inert]") === null && element.getBoundingClientRect().height > 0;
}

/**
 * What an element shows, as a stand-in draws it: a field's value (or its
 * placeholder, styled as one), else its text, without what only screen readers get.
 *
 * @param element The element.
 * @returns The text, how it looks, where it sits, and whether it wraps.
 */
function readText(element: HTMLElement): { text: string; look: TTextLook; box: TBox; multiline: boolean } {
  const style = getComputedStyle(element);
  const look = Object.fromEntries(TEXT_STYLES.map(key => [key, style[key]])) as TTextLook;

  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const placeholder = element.value.length === 0;

    return {
      text: placeholder ? element.placeholder : element.value,
      look: placeholder ? { ...look, color: getComputedStyle(element, "::placeholder").color } : look,
      box: contentBox(boxOf(element), style),
      multiline: element instanceof HTMLTextAreaElement,
    };
  }

  const copy = element.cloneNode(true) as HTMLElement;

  copy.querySelectorAll(".sr-only").forEach(hidden => hidden.remove());

  return { text: copy.textContent!, look, box: boxOf(element), multiline: false };
}

/**
 * Creates a stand-in on the page, out of the way of the pointer.
 *
 * @param parent Where it goes.
 * @param before What it goes before, if anything.
 * @returns The stand-in.
 */
function standIn(parent: Element, before: Element | null = null): HTMLElement {
  const node = document.createElement("div");

  node.setAttribute("aria-hidden", "true");
  node.dataset.morph = "";
  Object.assign(node.style, { position: "fixed", margin: "0", pointerEvents: "none", boxSizing: "border-box", overflow: "hidden" });
  parent.insertBefore(node, before);

  return node;
}

/**
 * Measures where fixed elements placed in a parent are laid out, with a probe at its origin.
 *
 * @param parent Where the stand-ins go.
 * @returns The frame.
 */
function frameOf(parent: Element): TFrame {
  const probe = standIn(parent);

  Object.assign(probe.style, { left: "0px", top: "0px", width: "100px", height: "100px", visibility: "hidden" });

  const { left, top, width } = probe.getBoundingClientRect();

  probe.remove();

  return { left, top, scale: width / 100 || 1 };
}

/**
 * Turns a box on the screen into one for a fixed element laid out in a frame.
 *
 * @param box The box on the screen.
 * @param frame Where fixed elements are laid out.
 * @returns The box to give the element.
 */
export function inFrame(box: TBox, frame: TFrame): TBox {
  return {
    left: (box.left - frame.left) / frame.scale,
    top: (box.top - frame.top) / frame.scale,
    width: box.width / frame.scale,
    height: box.height / frame.scale,
  };
}

/**
 * Keyframes that take a box from one place to another. Scaled (from its top
 * left corner), the box is laid out that much smaller, so it still covers
 * the same place on the screen.
 *
 * @param from Where it starts.
 * @param to Where it ends.
 * @param scales How much it is scaled at the start and at the end.
 * @returns The keyframes.
 */
export function travel(from: TBox, to: TBox, scales: readonly [number, number] = [1, 1]): Array<Keyframe> {
  return [from, to].map(({ left, top, width, height }, index) => ({
    left: `${left}px`,
    top: `${top}px`,
    width: `${width / scales[index]!}px`,
    height: `${height / scales[index]!}px`,
    transform: `scale(${scales[index]})`,
  }));
}

/**
 * How much bigger one text is than another.
 *
 * @param from The first text's font size.
 * @param to The second text's font size.
 * @returns The ratio, or 1 when either isn't known.
 */
export function sizeRatio(from: string, to: string): number {
  const ratio = Number.parseFloat(to) / Number.parseFloat(from);

  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}

/**
 * Morphs a dialog out of what opened it, and back into it: a surface grows
 * from one box to the other, taking on the dialog's color and corners, while
 * the texts travel to their places in the dialog, crossfading where they
 * differ. The dialog itself fades in under them, and takes over at the end.
 */
export class DialogMorph {
  private animations: Array<Animation> = [];
  // The dialog's own fade: once closed, it holds the dialog out of sight until it is taken off the page.
  private fade: Animation | null = null;
  private standIns: Array<HTMLElement> = [];
  // Dialog texts kept out of sight while their stand-ins travel, with the color they had.
  private covered: Array<[HTMLElement, string]> = [];
  private closing = false;
  // Stryker disable next-line MethodExpression: any text that differs between morphs will do.
  private readonly id = Math.random().toString(36).slice(2);

  /**
   * Creates the morph of one dialog.
   *
   * @param from What the dialog grows out of.
   */
  constructor(private readonly from: TMorphFrom) {}

  /**
   * Whether the dialog can morph back into what it came from: it's still on the page.
   *
   * @returns Whether it can.
   */
  canReturn(): boolean {
    return isShown(this.from.element);
  }

  /**
   * Grows the dialog out of what opened it, which steps aside while the dialog is open.
   *
   * @param dialog The dialog.
   * @returns How long it takes, in milliseconds.
   */
  open(dialog: HTMLElement): number {
    this.from.element.style.opacity = "0";
    this.from.element.dataset.morphedBy = this.id;

    if (prefersReducedMotion()) {
      return 0;
    }

    this.play(dialog, "normal");

    return MORPH_MS;
  }

  /**
   * Shrinks the dialog back into what opened it: from where the opening got to, if it hadn't ended.
   *
   * @param dialog The dialog.
   * @returns How long it takes, in milliseconds.
   */
  close(dialog: HTMLElement): number {
    this.closing = true;

    const opening = this.animations[0];

    if (opening !== undefined) {
      const elapsed = Number(opening.currentTime ?? 0);

      this.animations.forEach(animation => animation.reverse());
      this.fade?.reverse();

      return elapsed;
    }

    if (prefersReducedMotion()) {
      this.stop();

      return 0;
    }

    this.play(dialog, "reverse");

    return MORPH_MS;
  }

  /** Ends at once: the stand-ins go, the dialog's texts show, and what opened it comes back once closing. */
  stop(): void {
    this.animations.forEach(animation => animation.cancel());
    this.animations = [];

    if (!this.closing) {
      this.fade?.cancel();
    }

    this.fade = null;
    this.standIns.forEach(node => node.remove());
    this.standIns = [];
    this.covered.forEach(([element, color]) => (element.style.color = color));
    this.covered = [];

    // Unless a newer dialog grew out of it since.
    if (this.closing && this.from.element.dataset.morphedBy === this.id) {
      this.from.element.style.opacity = "";
      delete this.from.element.dataset.morphedBy;
    }
  }

  /**
   * Plays the morph, forward to open or backward to close.
   *
   * @param dialog The dialog.
   * @param direction Forward or backward.
   */
  private play(dialog: HTMLElement, direction: PlaybackDirection): void {
    const parent = dialog.parentElement!;
    const timing: KeyframeAnimationOptions = { duration: MORPH_MS, easing: EASING, direction, fill: "both" };
    const frame = frameOf(parent);
    const fromBox = inFrame(boxOf(this.from.element), frame);
    const dialogBox = inFrame(boxOf(dialog), frame);
    const body = dialog.querySelector(".modal__body");
    const fromLook = getComputedStyle(this.from.surface ?? this.from.element);
    const dialogLook = getComputedStyle(dialog);

    // The surface: under the dialog, which fades in over it. It never lets what's behind show
    // through: a see-through start takes the dialog's color, and a painted one fades off it.
    const surface = standIn(parent, dialog);
    const fromColor = isClear(fromLook.backgroundColor) ? dialogLook.backgroundColor : fromLook.backgroundColor;

    // The dialog's border color all along: only the width grows, from the source's.
    Object.assign(surface.style, { borderStyle: "solid", borderColor: dialogLook.borderColor, transformOrigin: "0 0" });
    this.standIns.push(surface);
    this.animations.push(surface.animate(travel(fromBox, dialogBox).map((frame, index) => ({
      ...frame,
      backgroundColor: index === 0 ? fromColor : dialogLook.backgroundColor,
      ...Object.fromEntries(SURFACE_STYLES.map(key => [key, (index === 0 ? fromLook : dialogLook)[key]])),
    })), timing));

    if (fromLook.backgroundImage !== "none" && fromLook.backgroundImage !== "") {
      const paint = document.createElement("div");

      Object.assign(paint.style, { position: "absolute", inset: "0", backgroundImage: fromLook.backgroundImage });
      surface.append(paint);
      this.animations.push(paint.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, easing: "linear" }));
    }

    this.fade = dialog.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { ...timing, easing: "linear" });

    for (const [slot, source] of Object.entries(this.from.texts) as Array<[TMorphSlot, HTMLElement]>) {
      const target = dialog.querySelector<HTMLElement>(TARGETS[slot]);

      if (target !== null) {
        this.travelText(parent, source, target, body, timing, frame);
      }
    }

    void this.animations[0]!.finished.then(() => this.stop(), () => {});
  }

  /**
   * Sends a text from its place in what opened the dialog to its place in the dialog:
   * one stand-in shows it as it was, fading out, and one as it will be, fading in.
   *
   * @param parent Where the stand-ins go.
   * @param source The text as it was.
   * @param target The text as it will be.
   * @param body The dialog's scrolling body, if any.
   * @param timing How the morph plays.
   * @param frame Where the stand-ins are laid out.
   */
  private travelText(parent: Element, source: HTMLElement, target: HTMLElement, body: Element | null, timing: KeyframeAnimationOptions, frame: TFrame): void {
    const before = readText(source);
    const after = readText(target);

    // Nothing to carry, or a field scrolled out of sight.
    if (before.text.trim().length === 0 || (body !== null && body.contains(target) && !overlaps(after.box, boxOf(body)))) {
      return;
    }

    // Both texts show at the same size all along, growing or shrinking from one's to the other's, so they
    // sit on each other while they crossfade. Lined up at the top where either wraps; centered on one line otherwise.
    const ratio = sizeRatio(before.look.fontSize, after.look.fontSize);
    const align = before.multiline || after.multiline ? "flex-start" : "center";

    for (const [shown, fade, scales] of [[before, [1, 1, 0], [1, ratio]], [after, [0, 0, 1], [1 / ratio, 1]]] as const) {
      const node = standIn(parent);

      node.textContent = shown.text;
      Object.assign(node.style, shown.look, {
        display: "flex",
        alignItems: align,
        whiteSpace: shown.multiline ? "pre-wrap" : "nowrap",
        lineHeight: "normal",
        transformOrigin: "0 0",
      });
      this.standIns.push(node);
      this.animations.push(node.animate(travel(inFrame(before.box, frame), inFrame(after.box, frame), scales), timing));
      this.animations.push(node.animate([{ opacity: fade[0] }, { opacity: fade[1], offset: 0.3 }, { opacity: fade[2], offset: 0.7 }, { opacity: fade[2] }], { ...timing, easing: "linear" }));
    }

    this.covered.push([target, target.style.color]);
    target.style.color = "transparent";
  }
}
