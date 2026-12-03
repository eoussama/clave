import { existsSync } from "node:fs";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

import { build } from "vite";

import { EXTRA_FILES, IMAGES_DIR } from "./vite.config.ts";



// Builds the website: the browser bundle, then the pages rendered to HTML with
// the same components, so they read fine before (or without) JavaScript. Then
// adds what lives elsewhere in the repository: the extension's images, the
// trailer when there is one, and Storybook under /storybook/.

const ROOT = import.meta.dirname;
const REPO = resolve(ROOT, "..");
const OUT = resolve(REPO, ".output/site");
const SSR_OUT = resolve(REPO, ".output/site-ssr");
const STORYBOOK = resolve(REPO, "storybook-static");
const configFile = resolve(ROOT, "vite.config.ts");

/**
 * Builds both bundles, renders each page into its HTML, removes the server
 * bundle, and copies in the extra files and Storybook.
 *
 * @returns Once the site is in `.output/site`.
 */
async function main(): Promise<void> {
  await build({ configFile, logLevel: "warn" });
  await build({ configFile, logLevel: "warn", build: { ssr: resolve(ROOT, "src/render.ts"), outDir: SSR_OUT, emptyOutDir: true } });

  const { render } = await import(pathToFileURL(resolve(SSR_OUT, "render.js")).href) as { render: (page: string) => { head: string; body: string } };

  for (const file of ["index.html", "privacy/index.html"]) {
    const { head, body } = render(file);
    const page = resolve(OUT, file);
    const html = await readFile(page, "utf8");

    if (!html.includes("<!--app-->")) {
      throw new Error(`${file} has no <!--app--> placeholder.`);
    }

    await writeFile(page, html.replace("<!--head-->", head).replace("<!--app-->", body));
  }
  await rm(SSR_OUT, { recursive: true, force: true });

  // The extension's logo and pictures, at /images, where Storybook's components ask for them.
  await cp(IMAGES_DIR, resolve(OUT, "images"), { recursive: true });

  // The trailer and its poster, once branding/video has them; the page leaves the video out until then.
  for (const [url, file] of Object.entries(EXTRA_FILES)) {
    if (existsSync(file)) {
      await cp(file, resolve(OUT, url.slice(1)));
    }
  }

  // Storybook, built by `pnpm storybook:build`. The website workflow always builds it first.
  if (existsSync(STORYBOOK)) {
    await cp(STORYBOOK, resolve(OUT, "storybook"), { recursive: true });
  }
  else if (process.env.CI !== undefined) {
    throw new Error("storybook-static is missing: run `pnpm storybook:build` before `pnpm site:build`.");
  }
  else {
    process.stdout.write("No storybook-static yet, so no /storybook/ (run `pnpm storybook:build` first to include it).\n");
  }

  process.stdout.write(`Built the website in ${OUT}\n`);
}

// Exits once done: the Sass compiler that preprocesses the components' styles
// runs in a child process that would otherwise keep Node waiting.
main().then(() => process.exit(0), (error: unknown) => {
  console.error(error);
  process.exit(1);
});
