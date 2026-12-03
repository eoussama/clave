// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { applyLocale, isRtl } from "~/lib/direction";



describe("the way text runs", () => {
  it("tells right to left from the element's direction", () => {
    const element = document.createElement("div");

    document.body.append(element);
    expect(isRtl(element)).toBe(false);

    element.style.direction = "rtl";
    expect(isRtl(element)).toBe(true);

    element.remove();
  });

  it("sets the page's language and direction from the messages, left to right unless they say otherwise", () => {
    const root = document.createElement("html");

    applyLocale(root, "ar", "rtl");
    expect([root.lang, root.dir]).toEqual(["ar", "rtl"]);

    applyLocale(root, "fr", "ltr");
    expect([root.lang, root.dir]).toEqual(["fr", "ltr"]);

    applyLocale(root, "en", "meta.dir");
    expect(root.dir).toBe("ltr");
  });
});
