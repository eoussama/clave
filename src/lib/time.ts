/**
 * Writes a moment as a short date and time, in the reader's language.
 *
 * @param time The moment, in milliseconds.
 * @param locale The language; the browser's by default.
 * @returns The date and time, like "Dec 1, 2026, 9:30 AM".
 */
export function formatMoment(time: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(time);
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
