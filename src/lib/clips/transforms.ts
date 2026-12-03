import { tryCatchSync } from "@eoussama/core";



/** A way to copy a clip other than as it is. */
export type TTransform = "trim" | "line" | "upper" | "lower" | "title" | "json";

export const TRANSFORMS: ReadonlyArray<TTransform> = ["trim", "line", "upper", "lower", "title", "json"];

/**
 * Pretty-prints text that is JSON.
 *
 * @param text The text.
 * @returns The JSON, indented, or `null` when the text isn't JSON.
 */
function prettyJson(text: string): string | null {
  const [error, value] = tryCatchSync<Error, unknown>(() => JSON.parse(text));

  return error === null && typeof value === "object" && value !== null ? JSON.stringify(value, null, 2) : null;
}

const APPLY: Record<TTransform, (text: string) => string | null> = {
  // Without the spaces and blank lines around it.
  trim: text => text.trim(),
  // Every line run into one, with single spaces.
  line: text => text.replace(/\s+/gu, " ").trim(),
  upper: text => text.toLocaleUpperCase(),
  lower: text => text.toLocaleLowerCase(),
  // Each word with a capital, the rest lowercase.
  title: text => text.toLocaleLowerCase().replace(/(^|[\s\-_/(["'])(\p{L})/gu, (_, before: string, letter: string) => `${before}${letter.toLocaleUpperCase()}`),
  json: prettyJson,
};

/**
 * Turns a clip's content into one of its other forms.
 *
 * @param text The content.
 * @param transform The form.
 * @returns The text, or `null` when the form doesn't apply (pretty JSON of text that isn't JSON).
 */
export function transform(text: string, transform: TTransform): string | null {
  return APPLY[transform](text);
}

/**
 * The forms a clip's content can be copied as: those that apply to it and change it.
 *
 * @param text The content.
 * @returns The forms.
 */
export function transformsFor(text: string): Array<TTransform> {
  return TRANSFORMS.filter((form) => {
    const result = transform(text, form);

    return result !== null && result !== text;
  });
}
