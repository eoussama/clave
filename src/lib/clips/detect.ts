/** What a clip holds, as told from its content; each kind is also the tag it gets. */
export type TClipKind = "email" | "link" | "number" | "password";

/** The tags detection can add, so it can tell them from the ones written by hand. */
export const KIND_TAGS: ReadonlyArray<TClipKind> = ["email", "link", "number", "password"];

const EMAIL = /^[\w.%+-]+@[\w-]+(?:\.[\w-]+)+$/u;
const LINK = /^(?:https?:\/\/|www\.)\S+$/iu;
const NUMBER = /^[+-]?(?:\d[\d\s.,'_]*\d|\d)%?$/u;

/**
 * Tells whether a single word looks like a password: long, with no spaces,
 * with a digit, and mixing at least three of lowercase, uppercase, digits
 * and symbols. The digit keeps capitalized words with punctuation (such as
 * `Groceries:` while it's being typed, or `README.md`) from passing.
 *
 * @param text The text.
 * @returns Whether it looks like a password.
 */
function looksLikePassword(text: string): boolean {
  if (text.length < 8 || text.length > 128 || /\s/u.test(text) || !/\p{N}/u.test(text)) {
    return false;
  }

  // With the digit, two of lowercase, uppercase and symbols make the three kinds.
  const others = [/\p{Ll}/u, /\p{Lu}/u, /[^\p{L}\p{N}]/u].filter(pattern => pattern.test(text)).length;

  return others >= 2;
}

/**
 * Tells what a clip holds: an email address, a link, a number, a password, or plain text.
 *
 * @param content The clip's content.
 * @returns The kind, or `null` for plain text.
 */
export function detectKind(content: string): TClipKind | null {
  // Blank text matches none of the kinds.
  const text = content.trim();

  if (EMAIL.test(text)) {
    return "email";
  }

  if (LINK.test(text)) {
    return "link";
  }

  if (NUMBER.test(text)) {
    return "number";
  }

  return looksLikePassword(text) ? "password" : null;
}

/**
 * Brings a clip's tags up to date with what its content holds: the tag of
 * the kind detected is added, and one detection added earlier for another
 * kind is taken off. Tags written by hand are left alone.
 *
 * @param tags The current tags.
 * @param previous The kind detected before, whose tag detection added.
 * @param next The kind detected now.
 * @returns The tags.
 */
export function retag(tags: ReadonlyArray<string>, previous: TClipKind | null, next: TClipKind | null): Array<string> {
  // Same kind as before: its tag was already offered, and stays off if it was taken off by hand.
  if (previous === next) {
    return [...tags];
  }

  const kept = tags.filter(tag => tag !== previous);

  return next === null || kept.includes(next) ? kept : [...kept, next];
}
