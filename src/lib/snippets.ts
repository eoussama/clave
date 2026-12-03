/** What a placeholder becomes: the date, the time, or both, as now. */
type TAuto = "date" | "time" | "datetime";

// `{date}`, `{time}`, `{datetime}`, and `{?Name}` for a field to fill in.
const PLACEHOLDER = /\{(date|time|datetime|\?([^{}\n]{1,40}))\}/gu;
const ANY_PLACEHOLDER = /\{(?:date|time|datetime|\?[^{}\n]{1,40})\}/u;

/**
 * Tells whether a clip's content is a snippet: it holds placeholders, filled in as it's copied.
 *
 * @param text The content.
 * @returns Whether it is.
 */
export function isSnippet(text: string): boolean {
  return ANY_PLACEHOLDER.test(text);
}

/**
 * The fields a snippet asks to be filled in, once each, in the order they come.
 *
 * @param text The content.
 * @returns The fields' names.
 */
export function snippetFields(text: string): Array<string> {
  return [...new Set([...text.matchAll(PLACEHOLDER)].flatMap(match => (match[2] === undefined ? [] : [match[2].trim()])))];
}

/**
 * Fills a snippet in: the date and time as now, and each field with what was typed for it.
 *
 * @param text The content.
 * @param values What was typed, by field; a field left out keeps its placeholder.
 * @param now The time now.
 * @param locale The language to write the date and time in; the browser's by default.
 * @returns The text to copy.
 */
export function fillSnippet(text: string, values: Readonly<Record<string, string>>, now: Date, locale?: string): string {
  const formats: Record<TAuto, Intl.DateTimeFormatOptions> = {
    date: { dateStyle: "medium" },
    time: { timeStyle: "short" },
    datetime: { dateStyle: "medium", timeStyle: "short" },
  };

  return text.replace(PLACEHOLDER, (placeholder, name: string, field: string | undefined) => {
    if (field === undefined) {
      return new Intl.DateTimeFormat(locale, formats[name as TAuto]).format(now);
    }

    return values[field.trim()] ?? placeholder;
  });
}
