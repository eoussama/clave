import { tryCatchSync } from "@eoussama/core";
import { encode } from "uqr";



/** A QR code drawn as one SVG path: the dark modules, on a grid with a quiet border around it. */
export type TQrDrawing = {
  /** The grid's width and height, border included, in modules. */
  size: number;
  path: string;
};

/** The light border a reader needs around the code, in modules. */
const BORDER = 4;

/**
 * Draws text as a QR code, made on the device (nothing is sent anywhere).
 *
 * @param text The text.
 * @returns The drawing, or `null` when the text is too long for a QR code.
 */
export function drawQr(text: string): TQrDrawing | null {
  const [error, code] = tryCatchSync(() => encode(text, { ecc: "M", border: 0 }));

  if (error !== null) {
    return null;
  }

  const path = code.data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x + BORDER} ${y + BORDER}h1v1h-1z`] : []))).join("");

  return { size: code.size + BORDER * 2, path };
}
