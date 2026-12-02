// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { createFlip, FADE_IN, FLIP_MS, NEW_CLIP_KEY, NO_FLIP } from "~/lib/components/flip";



describe("flip", () => {
  it("does nothing on its own", () => {
    const node = document.createElement("div");

    expect(NO_FLIP(node, { key: "x" })()).toEqual({});
  });

  it("fades an element that has no counterpart", () => {
    const [send] = createFlip();
    const node = document.createElement("div");
    const config = send(node, { key: NEW_CLIP_KEY })();

    expect(config.duration).toBe(150);
    expect(config.css?.(0.5, 0.5)).toBe("opacity: 0.5");
  });

  it("fades an element in once its delay is over, but out at once", () => {
    const [send, receive] = createFlip();

    expect(receive(document.createElement("div"), { key: "in", delay: 380 })().delay).toBe(380);
    expect(send(document.createElement("div"), { key: "out", delay: 380 })().delay).toBe(0);
  });

  it("fades a dialog in after its delay when nothing opened it to morph from", () => {
    const config = FADE_IN(document.createElement("div"), { key: "", delay: 380 })();

    expect(config.delay).toBe(380);
    expect(config.duration).toBe(150);
    expect(config.css?.(0.25, 0.75)).toBe("opacity: 0.25");
  });

  it("morphs between a sent element and the one that receives it, quickly", () => {
    const [send, receive] = createFlip();
    const from = document.createElement("div");
    const to = document.createElement("div");

    document.body.append(from, to);

    const outro = send(from, { key: "clip" });
    const intro = receive(to, { key: "clip" });

    expect(intro().duration).toBe(FLIP_MS);
    expect(outro().duration).toBe(FLIP_MS);
  });

  it("waits out the delay on both sides of a morph", () => {
    const [send, receive] = createFlip();
    const from = document.createElement("div");
    const to = document.createElement("div");

    document.body.append(from, to);

    const outro = send(from, { key: "late", delay: 380 });
    const intro = receive(to, { key: "late", delay: 380 });

    expect(intro().delay).toBe(380);
    expect(outro().delay).toBe(380);
  });
});
