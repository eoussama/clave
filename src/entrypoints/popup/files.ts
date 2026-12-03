import type { TClipFile } from "~/lib/clips/model";

import { tryCatch } from "@eoussama/core";



// A row's tile is 32 px across; a picture three times that stays sharp on any screen.
const THUMB_PX = 96;
// A thumbnail larger than this (a picture full of noise) is left out: every opening reads them all.
const THUMB_MAX_CHARS = 24_000;

/**
 * Reads a file into a data URL.
 *
 * @param blob The file.
 * @returns The data URL.
 */
async function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Tells what a file is, to keep it as a clip: its name, type and size, and for
 * an image the browser can read, its size in pixels and a small picture of it.
 *
 * @param file The file.
 * @returns What's known of it.
 */
export async function describeFile(file: File): Promise<TClipFile> {
  const described: TClipFile = { name: file.name || "file", type: file.type, size: file.size, width: null, height: null, thumb: null };

  if (!file.type.startsWith("image/")) {
    return described;
  }

  const [failure, bitmap] = await tryCatch(async () => createImageBitmap(file));

  // An image this browser can't draw (some SVG, HEIC) is kept all the same, without its picture.
  if (failure !== null) {
    return described;
  }

  const { width, height } = bitmap;
  const scale = Math.min(1, THUMB_PX / Math.max(width, height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));

  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const [, thumb] = await tryCatch(async () => dataUrl(await canvas.convertToBlob({ type: "image/webp", quality: 0.8 })));

  return { ...described, width, height, thumb: typeof thumb === "string" && thumb.length <= THUMB_MAX_CHARS ? thumb : null };
}

/**
 * Redraws an image as a PNG, the one image type every browser puts on the clipboard.
 *
 * @param blob The image.
 * @returns The PNG.
 */
export async function toPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);

  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();

  return canvas.convertToBlob({ type: "image/png" });
}
