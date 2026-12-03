import { describe, expect, it } from "vitest";

import { transform, TRANSFORMS, transformsFor } from "~/lib/clips/transforms";



describe("copying a clip in another form", () => {
  it("trims, runs lines into one, and changes case", () => {
    expect(transform("  Hello \n world  ", "trim")).toBe("Hello \n world");
    expect(transform(" one\n\n two\tthree ", "line")).toBe("one two three");
    expect(transform("Ça va", "upper")).toBe("ÇA VA");
    expect(transform("ÇA VA", "lower")).toBe("ça va");
  });

  it("capitalizes each word, after spaces, dashes, slashes, quotes and brackets", () => {
    expect(transform("hello WORLD-wide (big) 'quoted' snake_case path/to", "title")).toBe("Hello World-Wide (Big) 'Quoted' Snake_Case Path/To");
    expect(transform("éclair", "title")).toBe("Éclair");
  });

  it("pretty-prints JSON objects and arrays, and nothing else", () => {
    expect(transform("{\"a\":1,\"b\":[1,2]}", "json")).toBe("{\n  \"a\": 1,\n  \"b\": [\n    1,\n    2\n  ]\n}");
    expect(transform("[1]", "json")).toBe("[\n  1\n]");
    expect(transform("42", "json")).toBeNull();
    expect(transform("null", "json")).toBeNull();
    expect(transform("not json", "json")).toBeNull();
  });

  it("offers only the forms that apply and change the text", () => {
    expect(TRANSFORMS).toEqual(["trim", "line", "upper", "lower", "title", "json"]);
    expect(transformsFor("hello")).toEqual(["upper", "title"]);
    expect(transformsFor(" Hi\nthere ")).toEqual(["trim", "line", "upper", "lower", "title"]);
    expect(transformsFor("{\"a\":1}")).toEqual(["upper", "title", "json"]);
    expect(transformsFor("123")).toEqual([]);
  });
});
