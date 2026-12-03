import { describe, expect, it } from "vitest";

import { detectKind, newClipFields, retag } from "~/lib/clips/detect";



describe("colors and code", () => {
  it("tells a CSS color, in hex or a color function", () => {
    for (const color of ["#fff", "#61A3BA", "#61a3ba80", "#abcd", "rgb(97, 163, 186)", "rgba(0 0 0 / 50%)", "hsl(196deg 40% 55%)", "oklch(0.7 0.1 210)", "hwb(196 38% 27%)"]) {
      expect(detectKind(color), color).toBe("color");
    }

    for (const notColor of ["#ggg", "#12345", "rgb(red)", "rgb(1,2,3); background: url(x)", "fff", "rgb()x"]) {
      expect(detectKind(notColor), notColor).not.toBe("color");
    }
  });

  it("tells code: JSON, or text with several signs of code", () => {
    expect(detectKind("{\"name\": \"clave\"}")).toBe("code");
    expect(detectKind("[1, 2, 3]")).toBe("code");
    expect(detectKind("const add = (a, b) => {\n  return a + b;\n};")).toBe("code");
    expect(detectKind("SELECT id FROM clips WHERE pinned = 1;")).toBe("code");
    expect(detectKind("<div class=\"row\">\n  <span>{name}</span>\n</div>")).toBe("code");
    expect(detectKind("def greet(name):\n\treturn name")).toBe("code");
  });

  it("leaves prose with a brace or a semicolon as text", () => {
    expect(detectKind("Buy milk; call Sam (later) {maybe}")).toBeNull();
    expect(detectKind("Meeting notes: see https://example.com")).toBeNull();
    expect(detectKind("{not json")).toBeNull();
  });
});

describe("detecting what a clip holds", () => {
  it("tells email addresses", () => {
    expect(detectKind("oussama@example.com")).toBe("email");
    expect(detectKind("  first.last+tag@sub.example.co.uk ")).toBe("email");
    expect(detectKind("not an @ email")).toBeNull();
    expect(detectKind("mail me@example.com")).toBeNull();
    expect(detectKind("me@example.com today")).toBeNull();
  });

  it("tells links", () => {
    expect(detectKind("https://github.com/eoussama/clave")).toBe("link");
    expect(detectKind("www.example.com/path?q=1")).toBe("link");
    expect(detectKind("https://example.com and more")).toBeNull();
    expect(detectKind("see https://example.com")).toBeNull();
    expect(detectKind("http://example.com")).toBe("link");
  });

  it("tells numbers, with separators, signs and percents", () => {
    expect(detectKind("42")).toBe("number");
    expect(detectKind("+212 600 000 000")).toBe("number");
    expect(detectKind("-1,234.56")).toBe("number");
    expect(detectKind("75%")).toBe("number");
    expect(detectKind("12 apples")).toBeNull();
    expect(detectKind("7")).toBe("number");
    expect(detectKind("x")).toBeNull();
  });

  it("tells passwords from plain words", () => {
    expect(detectKind("hunter2!")).toBe("password");
    expect(detectKind("Tr0ub4dor&3")).toBe("password");
    expect(detectKind("correcthorsebatterystaple")).toBeNull();
    expect(detectKind("Short1!")).toBeNull();
    expect(detectKind("Has Spaces 123")).toBeNull();
    expect(detectKind("A1!".repeat(50))).toBeNull();
    expect(detectKind("Groceries:")).toBeNull();
    expect(detectKind("abcdefg1")).toBeNull();
    expect(detectKind("ABCDEFG1")).toBeNull();
    expect(detectKind("Abcdefg1")).toBe("password");
    expect(detectKind("abcdefg1!")).toBe("password");
    expect(detectKind("ABCDEFG1!")).toBe("password");
    expect(detectKind("aB1!".repeat(32))).toBe("password");
    expect(detectKind("README.md")).toBeNull();
  });

  it("calls the rest plain text", () => {
    expect(detectKind("Groceries: milk, eggs")).toBeNull();
    expect(detectKind("   ")).toBeNull();
  });
});

describe("retagging", () => {
  it("adds the tag of the kind detected, once", () => {
    expect(retag(["work"], null, "email")).toEqual(["work", "email"]);
    expect(retag(["email"], null, "email")).toEqual(["email"]);
    expect(retag(["work"], "email", "email")).toEqual(["work"]);
  });

  it("takes off the tag detection added before when the kind changes", () => {
    expect(retag(["work", "email"], "email", "link")).toEqual(["work", "link"]);
    expect(retag(["work", "email"], "email", null)).toEqual(["work"]);
  });

  it("leaves tags written by hand alone", () => {
    expect(retag(["work"], null, null)).toEqual(["work"]);
  });
});

describe("a new clip's fields", () => {
  it("start with no title and the tag of what the text holds", () => {
    expect(newClipFields("someone@example.com")).toEqual({ title: "", content: "someone@example.com", tags: ["email"], sensitive: false });
    expect(newClipFields("Groceries: milk, eggs")).toEqual({ title: "", content: "Groceries: milk, eggs", tags: [], sensitive: false });
  });

  it("are sensitive when the text is a password, as the new clip dialog makes them", () => {
    expect(newClipFields("Tr0ub4dor&3")).toEqual({ title: "", content: "Tr0ub4dor&3", tags: ["password"], sensitive: true });
  });
});
