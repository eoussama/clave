// The extension's design tokens, read from its sources (see scripts/serve.js) and laid out under the
// same names its components use (`--color-primary-hsl`, `--l93`, `--surface`...), so the recreated UI
// is styled like the real one. `.light` and `.dark` theme any part of the picture.

/** Lightness steps, light and dark (src/style/reset/_color.scss): dark turns the scale over. */
const DARK_STEPS = { 30: 78, 34: 74, 40: 68, 45: 62, 48: 58, 50: 55, 70: 45, 75: 37, 80: 32, 85: 26, 86: 25, 88: 23, 90: 21, 92: 19, 93: 17, 95: 15, 96: 13, 97: 12, 98: 10 };

/**
 * A color's channels.
 *
 * @param {string} hex `#rrggbb`.
 * @returns {{ rgb: string, hsl: string }} `r, g, b` and `h, s%`.
 */
function channels(hex) {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16));
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;

  if (d !== 0) {
    h = max === rn ? ((gn - bn) / d) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  }

  return { rgb: `${r}, ${g}, ${b}`, hsl: `${((h * 60) + 360) % 360}, ${s * 100}%` };
}

/**
 * The custom properties of one color.
 *
 * @param {string} name The token (`primary`).
 * @param {string} hex Its value.
 * @returns {string} Its declarations.
 */
function color(name, hex) {
  const { rgb, hsl } = channels(hex);

  return `--color-${name}: ${hex}; --color-${name}-rgb: ${rgb}; --color-${name}-hsl: ${hsl};`;
}

/**
 * The palette of one scheme, as in the extension's `palette` mixin.
 *
 * @param {Record<string, string>} c The colors read from the extension.
 * @param {"light" | "dark"} scheme The scheme.
 * @returns {string} Its declarations.
 */
function palette(c, scheme) {
  const shared = [
    color("plain", c["plain-light"]),
    color("primary", c["primary-light"]),
    `--color-on-accent: ${c["secondary-light"]};`,
    "--kind-link-hsl: var(--color-primary-hsl); --kind-email-hsl: 231, 38%; --kind-number-hsl: 152, 38%; --kind-password-hsl: 38, 80%; --kind-text-hsl: 200, 14%;",
  ];

  if (scheme === "light") {
    return [
      ...shared,
      ...["secondary", "text", "success", "failure", "warning"].map(name => color(name, c[`${name}-light`])),
      ...Object.keys(DARK_STEPS).map(step => `--l${step}: ${step}%;`),
      "--color-primary-strong: hsl(var(--color-primary-hsl), 30%); --color-primary-text: hsl(var(--color-primary-hsl), 34%);",
      "--color-secondary-strong: hsl(var(--color-secondary-hsl), 20%); --color-text-muted: hsl(var(--color-text-hsl), 45%);",
      "--color-warning-strong: hsl(var(--color-warning-hsl), 28%); --color-success-strong: hsl(var(--color-success-hsl), 28%); --color-failure-strong: hsl(var(--color-failure-hsl), 40%);",
      "--canvas: hsl(var(--color-primary-hsl), 96%); --surface: #ffffff; --card-border: hsl(var(--color-primary-hsl), 90%);",
      "--card-shadow: 0 1px 2px rgba(45, 50, 80, 0.06), 0 8px 22px -10px rgba(45, 50, 80, 0.22);",
      "--glow: 0 10px 20px -12px rgba(var(--color-primary-rgb), 0.95); color-scheme: light;",
    ].join("\n");
  }

  return [
    ...shared,
    ...["secondary", "text", "success", "failure", "warning"].map(name => color(name, c[`${name}-dark`])),
    ...Object.entries(DARK_STEPS).map(([step, value]) => `--l${step}: ${value}%;`),
    "--color-primary-strong: hsl(var(--color-primary-hsl), 78%); --color-primary-text: hsl(var(--color-primary-hsl), 72%);",
    "--color-secondary-strong: hsl(var(--color-secondary-hsl), 88%); --color-text-muted: hsl(60, 12%, 72%);",
    "--color-warning-strong: hsl(var(--color-warning-hsl), 66%); --color-success-strong: hsl(var(--color-success-hsl), 66%); --color-failure-strong: hsl(var(--color-failure-hsl), 74%);",
    "--canvas: hsl(var(--color-primary-hsl), 4%); --surface: hsl(var(--color-primary-hsl), 7%); --card-border: hsl(var(--color-primary-hsl), 13%);",
    "--card-shadow: 0 1px 2px rgba(0, 0, 0, 0.45), 0 10px 26px -12px rgba(0, 0, 0, 0.8);",
    "--glow: 0 10px 22px -12px rgba(var(--color-primary-rgb), 0.6); color-scheme: dark;",
  ].join("\n");
}

/** The logo: the extension's own. */
export const LOGO = "/src/assets/icon.png";

/** The extension's icons, by name. */
let ICONS = {};

/**
 * Loads the tokens and applies the palette.
 *
 * @returns {Promise<void>} Once applied.
 */
export async function loadTokens() {
  const { colors, icons } = await (await fetch("/tokens.json")).json();
  const style = document.createElement("style");

  ICONS = icons;
  style.textContent = `:root, .light {\n${palette(colors, "light")}\n}\n.dark {\n${palette(colors, "dark")}\n}`;
  document.head.append(style);
}

/**
 * One of the extension's icons, as SVG markup.
 *
 * @param {string} name The icon.
 * @returns {string} The SVG.
 */
export function icon(name) {
  const { viewBox, path } = ICONS[name] ?? ICONS.subject;

  return `<svg class="icon" viewBox="${viewBox}" aria-hidden="true"><path d="${path}"/></svg>`;
}
