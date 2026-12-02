import { describe, expect, it } from "vitest";

import { formatAge, formatMoment, wasEdited } from "~/lib/time";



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

describe("edited time edge", () => {
  it("counts a change within the second of the save as the save itself", () => {
    expect(wasEdited(0, 1_000)).toBe(false);
    expect(wasEdited(0, 1_001)).toBe(true);
  });
});

describe("how long ago", () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const now = Date.UTC(2026, 5, 15, 12);
  const age = (ago: number): string | null => formatAge(now - ago, now, "en-US");

  it("says nothing within the first minute, or for a moment yet to come", () => {
    expect(age(MINUTE - 1)).toBeNull();
    expect(age(-HOUR)).toBeNull();
  });

  it("counts minutes, then hours, then days", () => {
    expect(age(MINUTE)).toBe("1m");
    expect(age(HOUR - 1)).toBe("59m");
    expect(age(HOUR)).toBe("1h");
    expect(age(DAY - 1)).toBe("23h");
    expect(age(DAY)).toBe("1d");
    expect(age(7 * DAY - 1)).toBe("6d");
  });

  it("gives the date past a week, with the year only when it isn't this one", () => {
    expect(age(7 * DAY)).toBe("Jun 8");
    expect(formatAge(Date.UTC(2025, 5, 15, 12), now, "en-US")).toBe("Jun 15, 2025");
  });

  it("uses the browser's language by default", () => {
    expect(formatAge(now - 5 * MINUTE, now)).toBe(new Intl.NumberFormat(undefined, { style: "unit", unit: "minute", unitDisplay: "narrow" }).format(5));
  });
});
