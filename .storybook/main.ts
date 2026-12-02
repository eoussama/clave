import type { StorybookConfig } from "@storybook/svelte-vite";
import type { Plugin } from "vite";

import { resolve } from "node:path";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { generateChromeMessages, parseMessagesFile } from "@wxt-dev/i18n/build";



const root = resolve(import.meta.dirname, "..");
const I18N_ID = "\0clave:i18n";

/**
 * Serves `#i18n` from the English messages, since stories run outside the
 * extension and have no browser i18n API.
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

      const messages = generateChromeMessages(await parseMessagesFile(resolve(root, "src/locales/en.yml")));

      return `import { createStoryI18n } from ${JSON.stringify(resolve(import.meta.dirname, "i18n.ts"))};\nexport const i18n = createStoryI18n(${JSON.stringify(messages)});\n`;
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
