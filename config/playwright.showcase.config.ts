import { defineConfig } from "@playwright/test";



/** How each set of shots is taken: its color scheme, and the browser's language. */
const LOOKS = [
  { name: "light", colorScheme: "light", locale: "en-US" },
  { name: "dark", colorScheme: "dark", locale: "en-US" },
  // Only the scenes tagged @languages, in French and in Arabic (right to left).
  { name: "fr", colorScheme: "light", locale: "fr" },
  { name: "ar", colorScheme: "dark", locale: "ar" },
] as const;

/**
 * Takes the screenshots in `showcase/` from the built Chrome extension, named
 * `<scene>-<look>.png` (`home-light.png`, `home-ar.png`). `pnpm showcase`
 * builds it first. Not part of `pnpm check`, since it rewrites the images.
 */
export default defineConfig({
  testDir: "../showcase",
  outputDir: "../test-results",
  fullyParallel: true,
  reporter: "list",
  // The scenes wait for the popup to settle, which takes a moment more than a test.
  timeout: 60_000,
  // The extension's context is launched from these options (see tests/e2e/fixtures.ts):
  // the scheme, the motion and the pixel density go in them, and the locale becomes the browser's language.
  projects: LOOKS.map(look => ({
    name: look.name,
    grep: look.locale === "en-US" ? undefined : /@languages/,
    use: {
      locale: look.locale,
      contextOptions: {
        colorScheme: look.colorScheme,
        // Twice the pixels, for sharp shots on the stores and the website.
        deviceScaleFactor: 2,
        // Transitions finish at once, so no shot catches one halfway.
        reducedMotion: "reduce",
      },
    },
  })),
});
