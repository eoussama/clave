import { describe, expect, it } from "vitest";

import { detectKind } from "~/lib/clips/detect";
import { fillSnippet, isSnippet, snippetFields } from "~/lib/snippets";



const NOW = new Date(Date.UTC(2026, 11, 3, 9, 30));

describe("snippets", () => {
  it("tells a snippet by its placeholders", () => {
    expect(isSnippet("Today is {date}")).toBe(true);
    expect(isSnippet("Hi {?Name}!")).toBe(true);
    expect(isSnippet("A {brace} is not one")).toBe(false);
    expect(isSnippet("{?}")).toBe(false);
    expect(detectKind("Dear {?Name}, see you {date}.")).toBe("snippet");
  });

  it("lists the fields to fill in, once each, in order", () => {
    expect(snippetFields("{?Name} and {?Company}, {?Name} again, {date}")).toEqual(["Name", "Company"]);
    expect(snippetFields("{? Spaced }")).toEqual(["Spaced"]);
    expect(snippetFields("{date} only")).toEqual([]);
  });

  it("fills in the date, the time and the fields, leaving a field not given as it was", () => {
    const filled = fillSnippet("{?Name} on {date} at {time} ({datetime}), {?Other}", { Name: "Ada" }, NOW, "en-US");

    expect(filled).toMatch(/^Ada on Dec 3, 2026 at \d{1,2}:30\s?[AP]M \(Dec 3, 2026, \d{1,2}:30\s?[AP]M\), \{\?Other\}$/u);
  });

  it("matches a field by its name without the spaces around it", () => {
    expect(fillSnippet("{? Name }", { Name: "Sam" }, NOW, "en-US")).toBe("Sam");
  });

  it("writes the date in the language asked for", () => {
    expect(fillSnippet("{date}", {}, NOW, "fr-FR")).toBe("3 déc. 2026");
  });
});
