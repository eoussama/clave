import type { StorybookConfig } from "@storybook/svelte-vite";
import type { Plugin } from "vite";

import { readdir } from "node:fs/promises";
import { basename, resolve } from "node:path";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { generateChromeMessages, parseMessagesFile } from "@wxt-dev/i18n/build";



const root = resolve(import.meta.dirname, "..");
const I18N_ID = "\0clave:i18n";

/**
 * Serves `#i18n` from the messages of every language (switched from the toolbar),
 * since stories run outside the extension and have no browser i18n API.
 *
 * @returns The Vite plugin.
 */
function storyI18n(): Plugin {
  return {
    name: "clave:story-i18n",
    enforce: "pre",
    resolveId: id => (id === "#i18n" ? I18N_ID : null),
    async load(id) {
      if (id !== I18N_ID) {
        return null;
      }

      const folder = resolve(root, "src/locales");
      const files = (await readdir(folder)).filter(file => file.endsWith(".yml"));
      const locales = Object.fromEntries(await Promise.all(files.map(async file => [basename(file, ".yml"), generateChromeMessages(await parseMessagesFile(resolve(folder, file)))] as const)));

      for (const file of files) {
        this.addWatchFile(resolve(folder, file));
      }

      return `import { createStoryI18n } from ${JSON.stringify(resolve(import.meta.dirname, "i18n.ts"))};\nexport const i18n = createStoryI18n(${JSON.stringify(locales)});\n`;
    },
  };
}

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|svelte)"],
  addons: ["@storybook/addon-docs"],
  framework: "@storybook/svelte-vite",
  core: { disableTelemetry: true },
  staticDirs: ["../public"],
  viteFinal: config => ({
    ...config,
    plugins: [storyI18n(), svelte(), ...config.plugins ?? []],
    resolve: {
      ...config.resolve,
      alias: { ...config.resolve?.alias, "~": resolve(root, "src") },
    },
  }),
};

export default config;
