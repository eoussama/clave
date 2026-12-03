import type { TClipFields } from "./model";

import { isSnippet } from "../snippets";



/** What a clip holds, as told from its content; each kind is also the tag it gets. */
export type TClipKind = "snippet" | "email" | "link" | "color" | "number" | "code" | "password";

const EMAIL = /^[\w.%+-]+@[\w-]+(?:\.[\w-]+)+$/u;
const LINK = /^(?:https?:\/\/|www\.)\S+$/iu;
// A CSS color: hex, or a color function. Strict, as the row paints its tile with it.
const COLOR = /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?:[\d\s.,%/+-]|deg|turn|rad)*\))$/iu;
const NUMBER = /^[+-]?(?:\d[\d\s.,'_]*\d|\d)%?$/u;

// Signs of code, any three of which make text code: braces, a line ending with a semicolon,
// operators, keywords, an indented line, a markup tag, a call, a query.
const CODE_SIGNS: ReadonlyArray<RegExp> = [
  /[{}]/u,
  /;[ \t]*$/mu,
  /=>|===|!==|\+\+|&&|\|\||::/u,
  /\b(?:function|const|let|var|import|export|return|class|def|public|private|async|await|SELECT|FROM|WHERE)\b/u,
  /^(?: {2,}|\t)\S/mu,
  /<\/?[a-z][\w-]*(?:\s[^<>]*)?>/iu,
  /\w\([^()]*\)/u,
  /\bSELECT\s[^;]+?\sFROM\b/iu,
];

/**
 * Tells whether text looks like code: JSON, or text with enough of the signs of code.
 *
 * @param text The text, trimmed.
 * @returns Whether it does.
 */
function looksLikeCode(text: string): boolean {
  if (/^[[{]/u.test(text)) {
    try {
      JSON.parse(text);

      return true;
    }
    catch {
      // Not JSON: the signs tell.
    }
  }

  return CODE_SIGNS.filter(sign => sign.test(text)).length >= 3;
}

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
 * Tells what a clip holds: a snippet (with placeholders to fill in), an email address, a link, a
 * color, a number, code, a password, or plain text.
 *
 * @param content The clip's content.
 * @returns The kind, or `null` for plain text.
 */
export function detectKind(content: string): TClipKind | null {
  // Blank text matches none of the kinds.
  const text = content.trim();

  if (isSnippet(text)) {
    return "snippet";
  }

  if (EMAIL.test(text)) {
    return "email";
  }

  if (LINK.test(text)) {
    return "link";
  }

  if (COLOR.test(text)) {
    return "color";
  }

  if (NUMBER.test(text)) {
    return "number";
  }

  if (looksLikeCode(text)) {
    return "code";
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

/**
 * What a new clip holding some text starts out with, as the new clip dialog
 * fills it in: no title, the tag of what it holds, and sensitive when that's
 * a password.
 *
 * @param content The text.
 * @returns The clip's fields.
 */
export function newClipFields(content: string): TClipFields {
  const kind = detectKind(content);

  return { title: "", content, tags: kind === null ? [] : [kind], sensitive: kind === "password" };
}
