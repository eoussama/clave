import { describe, expect, it } from "vitest";

import { formatMoment, wasEdited } from "~/lib/time";



describe("time", () => {
  it("writes a short date and time in the given language", () => {
    const moment = Date.UTC(2026, 11, 1, 9, 30);

    expect(formatMoment(moment, "en-US")).toMatch(/Dec 1, 2026/);
    expect(formatMoment(moment, "fr-FR")).toMatch(/1 déc\. 2026/);
    expect(formatMoment(moment)).toBe(new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(moment));
  });

  it("only counts changes made after the save as edits", () => {
    expect(wasEdited(1_000, 1_500)).toBe(false);
    expect(wasEdited(1_000, 2_001)).toBe(true);
  });
});
