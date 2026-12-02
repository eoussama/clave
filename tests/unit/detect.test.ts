import { describe, expect, it } from "vitest";

import { detectKind, KIND_TAGS, retag } from "~/lib/clips/detect";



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

  it("has a tag for every kind", () => {
    expect(KIND_TAGS).toEqual(["email", "link", "number", "password"]);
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
