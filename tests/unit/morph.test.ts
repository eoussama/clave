// @vitest-environment happy-dom
import type { TBox } from "~/lib/components/morph";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { contentBox, DialogMorph, inFrame, isClear, isShown, MORPH_MS, overlaps, sizeRatio, travel } from "~/lib/components/morph";



type TFakeAnimation = {
  target: Element;
  keyframes: Array<Keyframe>;
  options: KeyframeAnimationOptions;
  currentTime: number | null;
  reversed: boolean;
  cancelled: boolean;
  finished: Promise<unknown>;
  reverse: () => void;
  cancel: () => void;
  end: () => void;
};

let played: Array<TFakeAnimation> = [];

/**
 * Stands in for the browser's media queries.
 *
 * @param reduce Whether reduced motion is asked for.
 */
function stubMotion(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" }));
}

/**
 * Places an element on the page with a box of its own.
 *
 * @param box Where it is.
 * @param tag What it is.
 * @returns The element.
 */
function placed<K extends keyof HTMLElementTagNameMap>(box: TBox, tag: K): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);

  element.getBoundingClientRect = () => ({ ...box, x: box.left, y: box.top, right: box.left + box.width, bottom: box.top + box.height, toJSON: () => ({}) });

  return element;
}

/**
 * A row with a title and content, and a dialog with its heading and fields, on the page.
 *
 * @returns The pieces.
 */
function scene(): { row: HTMLElement; title: HTMLElement; content: HTMLElement; dialog: HTMLElement; field: HTMLInputElement; area: HTMLTextAreaElement; heading: HTMLElement; body: HTMLElement } {
  const row = placed({ left: 10, top: 200, width: 360, height: 50 }, "div");
  const title = placed({ left: 60, top: 205, width: 100, height: 16 }, "span");
  const content = placed({ left: 60, top: 225, width: 250, height: 18 }, "span");
  const hint = document.createElement("span");
  const modal = document.createElement("div");
  const dialog = placed({ left: 30, top: 100, width: 320, height: 300 }, "div");
  const heading = placed({ left: 46, top: 116, width: 120, height: 22 }, "h2");
  const body = placed({ left: 30, top: 140, width: 320, height: 200 }, "div");
  const field = placed({ left: 46, top: 160, width: 288, height: 36 }, "input");
  const area = placed({ left: 46, top: 210, width: 288, height: 90 }, "textarea");

  title.textContent = "One";
  content.textContent = "First";
  hint.className = "sr-only";
  hint.textContent = "Hidden content";
  content.append(hint);
  row.append(title, content);
  heading.className = "modal__title";
  heading.textContent = "Clip Detail";
  field.name = "title";
  field.value = "One";
  area.name = "content";
  area.value = "First";
  body.className = "modal__body";
  body.append(field, area);
  dialog.append(heading, body);
  modal.append(dialog);
  document.body.replaceChildren(row, modal);

  return { row, title, content, dialog, field, area, heading, body };
}

beforeEach(() => {
  played = [];
  stubMotion(false);
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value(this: Element, keyframes: Array<Keyframe>, options: KeyframeAnimationOptions) {
      let end: () => void = () => {};
      let abort: () => void = () => {};
      const animation: TFakeAnimation = {
        target: this,
        keyframes,
        options,
        currentTime: 120,
        reversed: false,
        cancelled: false,
        finished: new Promise((resolve, reject) => {
          end = () => resolve(animation);
          abort = () => reject(new DOMException("Cancelled", "AbortError"));
        }),
        reverse: () => (animation.reversed = true),
        // As in the browser: cancelling rejects what waits for the end, a rejection nothing has to handle.
        cancel: () => {
          animation.cancelled = true;
          abort();
        },
        end: () => end(),
      };

      animation.finished.catch(() => {});
      played.push(animation);

      return animation;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
  document.body.replaceChildren();
  document.body.removeAttribute("inert");
});

describe("morph geometry", () => {
  it("finds a field's text inside its borders and padding", () => {
    const style = { borderLeftWidth: "1px", borderRightWidth: "2px", borderTopWidth: "3px", borderBottomWidth: "4px", paddingLeft: "10px", paddingRight: "20px", paddingTop: "5px", paddingBottom: "6px" };

    expect(contentBox({ left: 100, top: 50, width: 200, height: 40 }, style)).toEqual({ left: 111, top: 58, width: 167, height: 22 });
    expect(contentBox({ left: 0, top: 0, width: 10, height: 10 }, style)).toEqual({ left: 11, top: 8, width: 0, height: 0 });
  });

  it("tells boxes that overlap from those that only touch, or are apart", () => {
    const box = { left: 0, top: 0, width: 10, height: 10 };

    expect(overlaps(box, { left: 9, top: 9, width: 5, height: 5 })).toBe(true);
    expect(overlaps(box, { left: -4, top: -4, width: 5, height: 5 })).toBe(true);
    expect(overlaps(box, { left: 10, top: 0, width: 5, height: 5 })).toBe(false);
    expect(overlaps(box, { left: 0, top: 10, width: 5, height: 5 })).toBe(false);
    expect(overlaps(box, { left: -5, top: 0, width: 5, height: 5 })).toBe(false);
    expect(overlaps(box, { left: 0, top: -5, width: 5, height: 5 })).toBe(false);
  });

  it("tells a see-through color", () => {
    expect(isClear("transparent")).toBe(true);
    expect(isClear("rgba(0, 0, 0, 0)")).toBe(true);
    expect(isClear("rgba(0,0,0,0)")).toBe(true);
    expect(isClear("not rgba(0, 0, 0, 0)")).toBe(false);
    expect(isClear("rgba(0, 0, 0, 0) !important")).toBe(false);
    expect(isClear("rgba(1, 2, 3, 0.5)")).toBe(false);
    expect(isClear("rgb(0, 0, 0)")).toBe(false);
  });

  it("takes a box from one place to another, laid out smaller where scaled up", () => {
    expect(travel({ left: 1, top: 2, width: 30, height: 40 }, { left: 5, top: 6, width: 70, height: 80 })).toEqual([
      { left: "1px", top: "2px", width: "30px", height: "40px", transform: "scale(1)" },
      { left: "5px", top: "6px", width: "70px", height: "80px", transform: "scale(1)" },
    ]);
    expect(travel({ left: 1, top: 2, width: 30, height: 40 }, { left: 5, top: 6, width: 70, height: 80 }, [0.5, 2])).toEqual([
      { left: "1px", top: "2px", width: "60px", height: "80px", transform: "scale(0.5)" },
      { left: "5px", top: "6px", width: "35px", height: "40px", transform: "scale(2)" },
    ]);
  });

  it("turns a box on the screen into one for where fixed elements are laid out", () => {
    const box = { left: 110, top: 70, width: 40, height: 20 };

    expect(inFrame(box, { left: 0, top: 0, scale: 1 })).toEqual(box);
    expect(inFrame(box, { left: 100, top: 50, scale: 2 })).toEqual({ left: 5, top: 10, width: 20, height: 10 });
  });

  it("compares text sizes, and falls back on the same size", () => {
    expect(sizeRatio("12px", "18px")).toBe(1.5);
    expect(sizeRatio("normal", "18px")).toBe(1);
    expect(sizeRatio("0px", "18px")).toBe(1);
    expect(sizeRatio("12px", "0px")).toBe(1);
  });

  it("morphs back only into what is still drawn on the page", () => {
    const { row } = scene();
    const gone = placed({ left: 0, top: 0, width: 10, height: 10 }, "div");
    const flat = placed({ left: 0, top: 0, width: 10, height: 0 }, "div");

    document.body.append(flat);
    expect(isShown(row)).toBe(true);
    expect(isShown(gone)).toBe(false);
    expect(isShown(flat)).toBe(false);

    row.parentElement!.setAttribute("inert", "");
    expect(isShown(row)).toBe(false);
  });
});

describe("the dialog morph", () => {
  it("grows the dialog out of a row, its texts travelling to their fields, and leaves nothing behind", async () => {
    const { row, title, content, dialog, field, area, heading } = scene();
    const morph = new DialogMorph({ element: row, texts: { title, content } });

    expect(morph.open(dialog)).toBe(MORPH_MS);
    expect(row.style.opacity).toBe("0");

    // The surface, under the dialog, then two stand-ins for each text, over it.
    const standIns = [...document.querySelectorAll<HTMLElement>("[data-morph]")];

    expect(standIns).toHaveLength(5);
    expect(standIns[0]!.nextElementSibling).toBe(dialog);
    expect(standIns.slice(1).map(node => node.textContent)).toEqual(["One", "One", "First", "First"]);
    expect(standIns.every(node => node.getAttribute("aria-hidden") === "true")).toBe(true);
    expect(field.style.color).toBe("transparent");
    expect(area.style.color).toBe("transparent");
    expect(heading.style.color).toBe("");

    // The surface goes from the row's box to the dialog's; the content lines up at the top, where the field wraps.
    const surface = played[0]!;

    expect(surface.target).toBe(standIns[0]);
    expect(surface.keyframes[0]).toMatchObject({ left: "10px", top: "200px", width: "360px", height: "50px" });
    expect(surface.keyframes[1]).toMatchObject({ left: "30px", top: "100px", width: "320px", height: "300px" });
    expect(surface.options).toMatchObject({ duration: MORPH_MS, direction: "normal", fill: "both" });
    expect(standIns[1]!.style.alignItems).toBe("center");
    expect(standIns[3]!.style.alignItems).toBe("flex-start");
    expect(standIns[3]!.style.whiteSpace).toBe("nowrap");
    expect(standIns[4]!.style.whiteSpace).toBe("pre-wrap");

    // The dialog fades in under them, from halfway.
    const fade = played.find(animation => animation.target === dialog)!;

    expect(fade.keyframes).toEqual([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }]);

    // The texts as they were fade out, and as they will be fade in, each to the end.
    const fades = played.filter(animation => animation.target !== dialog && "opacity" in (animation.keyframes[0] ?? {}));

    expect(fades.map(animation => animation.keyframes.map(frame => frame.opacity))).toEqual([[1, 1, 0, 0], [0, 0, 1, 1], [1, 1, 0, 0], [0, 0, 1, 1]]);

    surface.end();
    await Promise.resolve();
    await Promise.resolve();

    expect(document.querySelectorAll("[data-morph]")).toHaveLength(0);
    expect(fade.cancelled).toBe(true);
    expect(field.style.color).toBe("");
    expect(row.style.opacity).toBe("0");
    expect(morph.canReturn()).toBe(true);

    // Closed: the morph plays backward, and the row comes back once it's over.
    expect(morph.close(dialog)).toBe(MORPH_MS);

    const back = played.find(animation => animation.options.direction === "reverse")!;

    back.end();
    await Promise.resolve();
    await Promise.resolve();

    expect(document.querySelectorAll("[data-morph]")).toHaveLength(0);
    expect(row.style.opacity).toBe("");
    expect(row.dataset.morphedBy).toBeUndefined();
    // The dialog stays faded out until it's taken off the page.
    expect(played.filter(animation => animation.target === dialog).at(-1)!.cancelled).toBe(false);
  });

  it("lays its stand-ins out where fixed elements are, in a moved and scaled ancestor", () => {
    const { row, dialog } = scene();
    const create = document.createElement.bind(document);
    let probed = false;

    // The first element made is the probe, here laid out from (100, 50), twice the size.
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const element = create(tag);

      if (!probed) {
        probed = true;
        element.getBoundingClientRect = () => ({ left: 100, top: 50, width: 200, height: 200, x: 100, y: 50, right: 300, bottom: 250, toJSON: () => ({}) });
      }

      return element;
    });
    new DialogMorph({ element: row, texts: {} }).open(dialog);
    vi.restoreAllMocks();

    expect(played[0]!.keyframes[0]).toMatchObject({ left: "-45px", top: "75px", width: "180px", height: "25px" });
    expect(played[0]!.keyframes[1]).toMatchObject({ left: "-35px", top: "25px", width: "160px", height: "150px" });
    // The probe is gone: only the surface is left.
    expect(document.querySelectorAll("[data-morph]")).toHaveLength(1);
  });

  it("turns back from where the opening got to", () => {
    const { row, title, dialog } = scene();
    const morph = new DialogMorph({ element: row, texts: { title } });

    morph.open(dialog);

    expect(morph.close(dialog)).toBe(120);
    expect(played.every(animation => animation.reversed)).toBe(true);

    // Before it even started: back at once.
    const again = new DialogMorph({ element: row, texts: {} });

    played = [];
    again.open(dialog);
    played[0]!.currentTime = null;
    expect(again.close(dialog)).toBe(0);
  });

  it("takes the dialog's color where the source is see-through, and fades a painted one off it", () => {
    const { row, dialog } = scene();

    dialog.style.backgroundColor = "rgb(1, 2, 3)";
    row.style.backgroundColor = "transparent";
    row.style.backgroundImage = "linear-gradient(red, blue)";
    new DialogMorph({ element: row, texts: {} }).open(dialog);

    const surface = played[0]!;

    expect(surface.keyframes.map(frame => frame.backgroundColor)).toEqual(["rgb(1, 2, 3)", "rgb(1, 2, 3)"]);

    const paint = surface.target.firstElementChild as HTMLElement;

    expect(paint.style.backgroundImage).toBe("linear-gradient(red, blue)");
    expect(played.find(animation => animation.target === paint)!.keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
  });

  it("starts the surface with the look given, in its own color", () => {
    const { row, dialog } = scene();
    const look = document.createElement("div");

    look.style.backgroundColor = "rgb(9, 8, 7)";
    look.style.borderRadius = "10px";
    document.body.append(look);
    new DialogMorph({ element: row, surface: look, texts: {} }).open(dialog);

    expect(played[0]!.keyframes[0]).toMatchObject({ backgroundColor: "rgb(9, 8, 7)", borderRadius: "10px" });
    expect(played[0]!.target.childElementCount).toBe(0);
  });

  it("carries a placeholder as shown, to a heading, at the same size all along", () => {
    const { row, dialog, heading } = scene();
    const label = placed({ left: 20, top: 60, width: 200, height: 20 }, "input");

    label.placeholder = "Save a new clip...";
    label.style.fontSize = "12px";
    heading.style.fontSize = "18px";
    row.append(label);
    new DialogMorph({ element: row, texts: { heading: label } }).open(dialog);

    const [before, after] = [...document.querySelectorAll<HTMLElement>("[data-morph]")].slice(1);

    expect([before!.textContent, after!.textContent]).toEqual(["Save a new clip...", "Clip Detail"]);
    expect(heading.style.color).toBe("transparent");

    const routes = played.filter(animation => animation.target === before || animation.target === after).filter(animation => "transform" in animation.keyframes[0]!);

    expect(routes.map(animation => animation.keyframes.map(frame => frame.transform))).toEqual([["scale(1)", "scale(1.5)"], [`scale(${1 / 1.5})`, "scale(1)"]]);
  });

  it("carries nothing for a blank text, a missing place, or a field scrolled out of sight", () => {
    const { row, title, content, dialog, field, area, body } = scene();
    const extra = document.createElement("span");

    title.textContent = "  ";
    field.remove();
    area.getBoundingClientRect = () => ({ left: 46, top: 900, width: 288, height: 90, x: 46, y: 900, right: 334, bottom: 990, toJSON: () => ({}) });
    body.append(area);
    extra.textContent = "Extra";
    new DialogMorph({ element: row, texts: { title, content, heading: extra } }).open(dialog);

    // The surface, and the heading's two.
    expect(document.querySelectorAll("[data-morph]")).toHaveLength(3);
    expect(area.style.color).toBe("");
  });

  it("dresses its stand-ins to stay out of the way, and times them", () => {
    const { row, title, dialog } = scene();

    dialog.style.borderColor = "rgb(4, 5, 6)";
    dialog.style.backgroundColor = "rgb(1, 2, 3)";
    dialog.style.borderRadius = "14px";
    row.style.backgroundColor = "rgb(7, 8, 9)";
    row.style.borderRadius = "0px";
    row.style.backgroundImage = "linear-gradient(red, blue)";
    new DialogMorph({ element: row, texts: { title } }).open(dialog);

    const [surface, before, after] = [...document.querySelectorAll<HTMLElement>("[data-morph]")];

    for (const node of [surface!, before!, after!]) {
      expect(node.getAttribute("data-morph")).toBe("");
      expect(node.style).toMatchObject({ position: "fixed", margin: "0px", pointerEvents: "none", boxSizing: "border-box", overflow: "hidden" });
    }

    expect(surface!.style).toMatchObject({ borderStyle: "solid", borderColor: "rgb(4, 5, 6)", transformOrigin: "0 0" });
    expect(before!.style).toMatchObject({ display: "flex", lineHeight: "normal", transformOrigin: "0 0" });

    // The surface goes from the row's look to the dialog's, on the morph's curve.
    const [grow] = played;

    expect(grow!.options.easing).toBe("cubic-bezier(0.2, 0, 0, 1)");
    expect(grow!.keyframes.map(frame => [frame.backgroundColor, frame.borderRadius])).toEqual([["rgb(7, 8, 9)", "0px"], ["rgb(1, 2, 3)", "14px"]]);

    // Fades run evenly: the paint coming off the surface, the dialog, and the texts.
    const paint = surface!.firstElementChild as HTMLElement;

    expect(paint.style).toMatchObject({ position: "absolute", inset: "0" });

    for (const target of [paint, dialog, before!]) {
      expect(played.filter(animation => animation.target === target).at(-1)!.options).toMatchObject({ easing: "linear", duration: MORPH_MS, fill: "both" });
    }
  });

  it("reads a placeholder's own color", () => {
    const { row, dialog, heading } = scene();
    const label = placed({ left: 20, top: 60, width: 200, height: 20 }, "input");
    const real = window.getComputedStyle.bind(window);

    label.placeholder = "Save a new clip...";
    row.append(label);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);

      return pseudo === "::placeholder" ? { ...style, color: "rgb(9, 9, 9)" } as CSSStyleDeclaration : style;
    });
    new DialogMorph({ element: row, texts: { heading: label } }).open(dialog);
    vi.restoreAllMocks();

    expect(heading.style.color).toBe("transparent");
    expect(document.querySelectorAll<HTMLElement>("[data-morph]")[1]!.style.color).toBe("rgb(9, 9, 9)");
  });

  it("carries nothing for a text that is only spaces, even to a place it has", () => {
    const { row, title, dialog, field } = scene();

    title.textContent = "   ";
    new DialogMorph({ element: row, texts: { title } }).open(dialog);

    expect(document.querySelectorAll("[data-morph]")).toHaveLength(1);
    expect(field.style.color).toBe("");
  });

  it("stops with nothing running, as under reduced motion", () => {
    stubMotion(true);

    const { row, dialog } = scene();
    const morph = new DialogMorph({ element: row, texts: {} });

    morph.open(dialog);
    expect(() => morph.stop()).not.toThrow();
    expect(row.style.opacity).toBe("0");
  });

  it("only hides the source with reduced motion, and brings it back once closed", () => {
    stubMotion(true);

    const { row, title, dialog } = scene();
    const morph = new DialogMorph({ element: row, texts: { title } });

    expect(morph.open(dialog)).toBe(0);
    expect(row.style.opacity).toBe("0");
    expect(played).toHaveLength(0);

    expect(morph.close(dialog)).toBe(0);
    expect(row.style.opacity).toBe("");
  });

  it("leaves a source alone that a newer dialog grew out of since", () => {
    const { row, dialog } = scene();
    const first = new DialogMorph({ element: row, texts: {} });

    stubMotion(true);
    first.open(dialog);
    new DialogMorph({ element: row, texts: {} }).open(dialog);
    first.close(dialog);

    expect(row.style.opacity).toBe("0");
  });

  it("stops at once, keeping the source aside while the dialog stays open", () => {
    const { row, title, dialog, field } = scene();
    const morph = new DialogMorph({ element: row, texts: { title } });

    morph.open(dialog);
    morph.stop();

    expect(document.querySelectorAll("[data-morph]")).toHaveLength(0);
    expect(field.style.color).toBe("");
    expect(row.style.opacity).toBe("0");
    expect(played.every(animation => animation.cancelled)).toBe(true);
  });
});
