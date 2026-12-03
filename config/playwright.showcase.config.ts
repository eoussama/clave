import { defineConfig } from "@playwright/test";



/**
 * Takes the screenshots in `showcase/` from the built Chrome extension, once
 * in each color scheme (`home-light.png`, `home-dark.png`). `pnpm showcase`
 * builds it first. Not part of `pnpm check`, since it rewrites the images.
 */
export default defineConfig({
  testDir: "../showcase",
  outputDir: "../test-results",
  fullyParallel: true,
  reporter: "list",
  // The scenes wait for the popup to settle, which takes a moment more than a test.
  timeout: 60_000,
  use: {
    locale: "en-US",
  },
  // The extension's context is launched from these options (see tests/e2e/fixtures.ts),
  // so the scheme, the motion and the pixel density go in them.
  projects: (["light", "dark"] as const).map(scheme => ({
    name: scheme,
    use: {
      contextOptions: {
        colorScheme: scheme,
        // Twice the pixels, for sharp shots on the stores and the website.
        deviceScaleFactor: 2,
        // Transitions finish at once, so no shot catches one halfway.
        reducedMotion: "reduce",
      },
    },
  })),
});
