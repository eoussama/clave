const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/**
 * Tells a file's size in words: "840 B", "12 kB", "1.4 MB", in a language's own numbers.
 *
 * @param bytes The size, in bytes.
 * @param locale The language to write it in.
 * @returns The size.
 */
export function formatSize(bytes: number, locale?: string): string {
  let value = Math.max(0, bytes);
  let unit = 0;

  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }

  // Whole bytes and kilobytes; a tenth for the larger units, where it still tells sizes apart.
  const digits = unit < 2 ? 0 : 1;

  return new Intl.NumberFormat(locale, { style: "unit", unit: UNITS[unit], unitDisplay: "short", maximumFractionDigits: digits }).format(value);
}
