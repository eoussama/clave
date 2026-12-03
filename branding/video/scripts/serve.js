import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";



/**
 * Prints a line.
 *
 * @param {string} line The line.
 */
function log(line = "") {
  process.stdout.write(`${line}\n`);
}

/** The repository: the trailer reads the extension's logo, icons and palette from it. */
export const REPO = resolve(import.meta.dirname, "../../..");

/** Where the composition is served, relative to the repository. */
export const PAGE = "/branding/video/src/index.html";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
};

/**
 * Reads the extension's palette from its Sass variables, so the trailer draws in the same colors.
 *
 * @returns {Promise<Record<string, string>>} Each color by name (`primary-light`, `text-dark`...).
 */
async function palette() {
  const source = await readFile(join(REPO, "src/style/vars/_color.scss"), "utf8");
  const colors = {};

  for (const [, name, value] of source.matchAll(/\$color-([a-z]+-(?:light|dark)):\s*(#[0-9a-f]{6})/gi)) {
    colors[name] = value;
  }

  return colors;
}

/**
 * Reads the extension's icons (Node strips the types of `icons.ts`).
 *
 * @returns {Promise<Record<string, { viewBox: string, path: string }>>} The icons by name.
 */
async function icons() {
  const url = pathToFileURL(join(REPO, "src/lib/components/icons/icons.ts"));
  const module = await import(`${url.href}?t=${Date.now()}`);

  return module.ICONS;
}

/**
 * Serves the repository's files, and the extension's design tokens at `/tokens.json`.
 *
 * @param {number} port The port, or 0 for any free one.
 * @returns {Promise<{ url: string, close: () => Promise<void> }>} The page's address, and how to stop.
 */
export async function serve(port = 0) {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);

    try {
      if (path === "/tokens.json") {
        response.writeHead(200, { "content-type": TYPES[".json"], "cache-control": "no-store" });
        response.end(JSON.stringify({ colors: await palette(), icons: await icons() }));

        return;
      }

      const file = normalize(join(REPO, path));

      if (!file.startsWith(REPO + sep)) {
        response.writeHead(403).end();

        return;
      }

      const body = await readFile(file);

      response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      response.end(body);
    }
    catch {
      response.writeHead(404).end();
    }
  });

  await new Promise(done => server.listen(port, "127.0.0.1", done));

  const address = server.address();

  return {
    url: `http://127.0.0.1:${address.port}${PAGE}`,
    close: async () => new Promise(done => server.close(() => done())),
  };
}

// Run on its own (`pnpm dev`), it serves the composition to scrub through in a browser.
if (import.meta.main) {
  const { url } = await serve(Number(process.env.PORT ?? 5173));

  log(`The trailer, to scrub through: ${url}`);
}
