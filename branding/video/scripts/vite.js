// Serves the capture page (capture/): the extension's real components, built with the extension's own
// Vite, Svelte and i18n tooling (from the repository's dependencies), as Storybook does.

import { readdir, readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { svelte, vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { generateChromeMessages, parseMessagesFile } from "@wxt-dev/i18n/build";
import { createServer } from "vite";



const REPO = resolve(import.meta.dirname, "../../..");
const I18N_ID = "\0clave:i18n";

/**
 * Serves `#i18n` from the messages of every language, switched at run time, as Storybook does.
 *
 * @returns {import("vite").Plugin} The plugin.
 */
function i18n() {
  return {
    name: "clave:capture-i18n",
    enforce: "pre",
    resolveId: id => (id === "#i18n" ? I18N_ID : null),
    async load(id) {
      if (id !== I18N_ID) {
        return null;
      }

      const folder = resolve(REPO, "src/locales");
      const files = (await readdir(folder)).filter(file => file.endsWith(".yml"));
      const locales = Object.fromEntries(await Promise.all(files.map(async file => [basename(file, ".yml"), generateChromeMessages(await parseMessagesFile(resolve(folder, file)))])));

      return `import { createStoryI18n } from ${JSON.stringify(resolve(REPO, ".storybook/i18n.ts"))};\nexport const i18n = createStoryI18n(${JSON.stringify(locales)});\n`;
    },
  };
}

/**
 * Starts the capture page's server.
 *
 * @returns {Promise<{ url: string, close: () => Promise<void> }>} Its address, and how to stop it.
 */
export async function serveCapture() {
  // The popup's foot shows the extension's version, as the manifest gives it.
  const { version } = JSON.parse(await readFile(resolve(REPO, "package.json"), "utf8"));
  const server = await createServer({
    configFile: false,
    root: resolve(import.meta.dirname, "../capture"),
    publicDir: resolve(REPO, "public"),
    logLevel: "error",
    plugins: [i18n(), svelte({ configFile: false, preprocess: vitePreprocess() })],
    define: { __CLAVE_VERSION__: JSON.stringify(version) },
    resolve: { alias: { "~": resolve(REPO, "src") } },
    server: { port: 0, strictPort: false, fs: { allow: [REPO] } },
  });

  await server.listen();

  return { url: server.resolvedUrls.local[0], close: async () => server.close() };
}
