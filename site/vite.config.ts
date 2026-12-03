import type { Connect, Plugin } from "vite";

import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import sharp from "sharp";
import { defineConfig } from "vite";



const ROOT = import.meta.dirname;
const REPO = resolve(ROOT, "..");
const { version } = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8")) as { version: string };

/** Each browser's store page, or `""` while it isn't live. */
const stores = JSON.parse(readFileSync(resolve(ROOT, "stores.json"), "utf8")) as Record<"chrome" | "edge" | "firefox", string>;

const VIDEO = resolve(REPO, "branding/video");

/** The trailer's poster: `poster.jpg`, or the YouTube thumbnail, whichever `branding/video` has. */
const poster = [resolve(VIDEO, "poster.jpg"), resolve(VIDEO, "thumbnail.png")].find(file => existsSync(file)) ?? null;

/**
 * Files the site serves from elsewhere in the repository, by their URL on the
 * site. `build.ts` copies them into the built site; the dev server serves them
 * from where they are. The trailer and its poster are optional: the page
 * leaves the video out until `branding/video/trailer.mp4` is there.
 */
export const EXTRA_FILES: Record<string, string> = {
  "/trailer.mp4": resolve(VIDEO, "trailer.mp4"),
  ...(poster === null ? {} : { [`/trailer-poster${extname(poster)}`]: poster }),
};

/** The extension's own images (`public/images`), at `/images`, where Storybook's components look for them too. */
export const IMAGES_DIR = resolve(REPO, "public/images");

const trailer = {
  video: existsSync(EXTRA_FILES["/trailer.mp4"]!),
  poster: poster === null ? null : `/trailer-poster${extname(poster)}`,
};

const TYPES: Record<string, string> = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };

/**
 * Lists the live store pages in the page's structured data, so search
 * engines get the same links as the buttons.
 *
 * @returns The Vite plugin.
 */
function installUrls(): Plugin {
  return {
    name: "clave:install-urls",
    transformIndexHtml(html) {
      return html.replace("\"%INSTALL_URLS%\"", JSON.stringify(Object.values(stores).filter(url => url !== "" && url !== "soon")));
    },
  };
}

/**
 * Serves the extra files and the extension's images on the dev server, as the
 * built site has them.
 *
 * @returns The Vite plugin.
 */
function extraFiles(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    const url = (request.url ?? "").split("?")[0]!;
    const file = EXTRA_FILES[url] ?? (url.startsWith("/images/") ? resolve(IMAGES_DIR, url.slice("/images/".length)) : null);

    if (file === null || !file.startsWith(REPO) || !existsSync(file)) {
      next();

      return;
    }

    response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
    createReadStream(file).pipe(response);
  };

  return {
    name: "clave:extra-files",
    configureServer(server) {
      server.middlewares.use(serve);
    },
  };
}

/**
 * Serves a PNG imported with `?webp` as a lossless WebP: the same pixels, in
 * fewer bytes. The showcase PNGs stay as they are for the README and the
 * stores; the site converts them as it builds, keeping each file's name, and
 * reuses a conversion until its PNG changes.
 *
 * @returns The Vite plugin.
 */
function webp(): Plugin {
  const cache = resolve(REPO, "node_modules/.cache/site-webp");
  const converting = new Map<string, Promise<void>>();

  /**
   * Converts a PNG, unless its WebP is newer.
   *
   * @param png The PNG.
   * @param out The WebP.
   * @returns Once converted.
   */
  async function convert(png: string, out: string): Promise<void> {
    const fresh = existsSync(out) && statSync(out).mtimeMs >= statSync(png).mtimeMs;

    if (!fresh) {
      mkdirSync(cache, { recursive: true });
      await sharp(png).webp({ lossless: true, effort: 6 }).toFile(out);
    }
  }

  return {
    name: "clave:webp",
    enforce: "pre",
    resolveId(source, importer) {
      return source.endsWith(".png?webp") && importer !== undefined ? `${resolve(dirname(importer), source.slice(0, -"?webp".length))}?webp` : null;
    },
    async load(id) {
      if (!id.endsWith(".png?webp")) {
        return null;
      }

      const png = id.slice(0, -"?webp".length);
      const out = resolve(cache, `${basename(png, ".png")}.webp`);

      this.addWatchFile(png);

      // One conversion per file, even when several components import it at once.
      if (!converting.has(out)) {
        converting.set(out, convert(png, out).finally(() => converting.delete(out)));
      }

      await converting.get(out);

      return `export { default } from ${JSON.stringify(out)};`;
    },
  };
}

/**
 * The website at clave.ouss.es. `pnpm site` serves it with hot reload;
 * `pnpm site:build` builds it into `.output/site`, with the pages rendered to
 * HTML and Storybook under `/storybook/` (see `build.ts`).
 */
export default defineConfig({
  root: ROOT,
  base: "/",
  define: {
    __VERSION__: JSON.stringify(version),
    __STORES__: JSON.stringify(stores),
    __TRAILER__: JSON.stringify(trailer),
  },
  plugins: [webp(), installUrls(), extraFiles(), svelte({ configFile: resolve(REPO, "svelte.config.js") })],
  build: {
    outDir: resolve(REPO, ".output/site"),
    emptyOutDir: true,
    // Fonts and images stay files, so the page's CSP needs no data: URLs.
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        home: resolve(ROOT, "index.html"),
        privacy: resolve(ROOT, "privacy/index.html"),
      },
    },
  },
  server: {
    fs: { allow: [REPO] },
  },
});
