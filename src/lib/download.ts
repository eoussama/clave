/**
 * Saves a file through a temporary link, which works in the popup without
 * the downloads permission.
 *
 * @param filename The file name.
 * @param blob The file.
 */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();

  // Give the browser time to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Saves text as a file.
 *
 * @param filename The file name.
 * @param content The file content.
 * @param type The MIME type.
 */
export function downloadText(filename: string, content: string, type: string): void {
  downloadBlob(filename, new Blob([content], { type: `${type};charset=utf-8` }));
}
