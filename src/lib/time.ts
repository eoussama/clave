/**
 * Writes a moment as a short date and time, in the reader's language.
 *
 * @param time The moment, in milliseconds.
 * @param locale The language; the browser's by default.
 * @returns The date and time, like "Dec 1, 2026, 9:30 AM".
 */
export function formatMoment(time: number, locale?: string): string {
  return dateFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(time);
}

const formats = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();

/**
 * A date formatter, built once per language and options.
 *
 * @param locale The language.
 * @param options How to write the date.
 * @returns The formatter.
 */
function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  // Stryker disable next-line StringLiteral: the kind only keeps the keys of both formatters apart, which their other parts do too.
  const key = JSON.stringify(["date", locale, options]);
  const format = formats.get(key) ?? new Intl.DateTimeFormat(locale, options);

  // Stryker disable next-line CallExpression: kept only to save making it again.
  formats.set(key, format);

  return format as Intl.DateTimeFormat;
}

/**
 * Tells whether a clip was edited after it was saved, past the second the save itself took.
 *
 * @param createdAt When it was saved.
 * @param updatedAt When it last changed.
 * @returns Whether it was edited.
 */
export function wasEdited(createdAt: number, updatedAt: number): boolean {
  return updatedAt - createdAt > 1_000;
}

const MINUTE = 60_000;

/**
 * Writes a count of minutes, hours or days in the fewest letters, like "5m".
 *
 * @param value The count.
 * @param unit The unit.
 * @param locale The language.
 * @returns The count with its unit.
 */
function compact(value: number, unit: "minute" | "hour" | "day", locale: string | undefined): string {
  // Stryker disable next-line StringLiteral: the kind only keeps the keys of both formatters apart, which their other parts do too.
  const key = JSON.stringify(["unit", locale, unit]);
  const format = formats.get(key) ?? new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "narrow" });

  // Stryker disable next-line CallExpression: kept only to save making it again.
  formats.set(key, format);

  return format.format(value);
}

/**
 * Writes how long ago something happened, as briefly as a list row has room
 * for: minutes, hours or days within a week ("5m", "3h", "2d"), else the
 * date ("Jun 8", with the year when it isn't this one).
 *
 * @param time The moment, in milliseconds.
 * @param now The current time.
 * @param locale The language; the browser's by default.
 * @returns How long ago, or `null` within the first minute (or for a moment yet to come).
 */
export function formatAge(time: number, now: number, locale?: string): string | null {
  const minutes = Math.floor((now - time) / MINUTE);

  if (minutes < 1) {
    return null;
  }

  if (minutes < 60) {
    return compact(minutes, "minute", locale);
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return compact(hours, "hour", locale);
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return compact(days, "day", locale);
  }

  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();

  return dateFormat(locale, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) }).format(time);
}
