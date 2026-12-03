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

/** The part of the Clipboard API Clave uses for images. */
export type TImageClipboard = Pick<Clipboard, "write">;

/** Makes a clipboard entry; the browser's `ClipboardItem` by default. */
export type TClipboardItem = new (items: Record<string, Blob | Promise<Blob>>) => ClipboardItem;

/**
 * Puts an image on the system clipboard, as a PNG, the one image type every
 * browser puts there. It's handed over still being made, so the copy keeps
 * the click that asked for it.
 *
 * @param blob The image.
 * @param toPng Makes it a PNG, when it isn't one.
 * @param clipboard The clipboard; the browser's by default.
 * @param Item Makes the clipboard entry; the browser's `ClipboardItem` by default.
 * @returns Whether the image was copied.
 */
export async function copyImage(
  blob: Blob,
  toPng: (blob: Blob) => Promise<Blob>,
  clipboard: TImageClipboard | undefined = globalThis.navigator?.clipboard,
  Item: TClipboardItem | undefined = globalThis.ClipboardItem,
): Promise<boolean> {
  // Stryker disable next-line ConditionalExpression,LogicalOperator,BlockStatement: writing to a missing clipboard, or making a missing entry, fails below just the same; this only spares redrawing the picture.
  if (clipboard === undefined || Item === undefined) {
    return false;
  }

  const png = blob.type === "image/png" ? Promise.resolve(blob) : toPng(blob);
  const [error] = await tryCatch(async () => clipboard.write([new Item({ "image/png": png })]));

  return error === null;
}
