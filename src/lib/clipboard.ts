import { tryCatch } from "@eoussama/core";



/** The part of the Clipboard API Clave uses. */
export type TClipboard = Pick<Clipboard, "writeText">;

/**
 * Puts text on the system clipboard.
 *
 * @param text The text to copy.
 * @param clipboard The clipboard; the browser's by default.
 * @returns Whether the text was copied.
 */
export async function copyText(text: string, clipboard: TClipboard | undefined = globalThis.navigator?.clipboard): Promise<boolean> {
  // Stryker disable next-line ConditionalExpression,BlockStatement: writing to a missing clipboard fails below just the same.
  if (clipboard === undefined) {
    return false;
  }

  const [error] = await tryCatch(async () => clipboard.writeText(text));

  return error === null;
}
