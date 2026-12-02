// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { createFlip, NEW_CLIP_KEY, NO_FLIP } from "~/lib/components/flip";



describe("flip", () => {
  it("does nothing on its own", () => {
    const node = document.createElement("div");

    expect(NO_FLIP(node, { key: "x" })()).toEqual({});
  });

  it("fades an element that has no counterpart", () => {
    const [send] = createFlip();
    const node = document.createElement("div");
    const config = send(node, { key: NEW_CLIP_KEY })();

    expect(config.duration).toBe(200);
    expect(config.css?.(0.5, 0.5)).toBe("opacity: 0.5");
  });

  it("morphs between a sent element and the one that receives it, timed by the distance", () => {
    const [send, receive] = createFlip();
    const from = document.createElement("div");
    const to = document.createElement("div");

    document.body.append(from, to);

    const outro = send(from, { key: "clip" });
    const intro = receive(to, { key: "clip" });

    expect(typeof intro().duration).toBe("number");
    expect(typeof outro().duration).toBe("number");
  });
});
