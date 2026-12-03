import type { Preview } from "@storybook/svelte-vite";

import { i18n } from "#i18n";

import { applyLocale } from "../src/lib/direction";

import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/700.css";
import "../src/style/main.scss";
import "./preview.scss";



const preview: Preview = {
  tags: ["autodocs"],
  // Light or dark, from the toolbar, as the popup's settings would pick it.
  globalTypes: {
    theme: {
      description: "Color scheme",
      toolbar: { title: "Theme", icon: "mirror", items: ["light", "dark"], dynamicTitle: true },
    },
    // Each language Clave speaks; Arabic runs right to left.
    locale: {
      description: "Language",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: [
          { value: "en", title: "English" },
          { value: "fr", title: "Français" },
          { value: "es", title: "Español" },
          { value: "de", title: "Deutsch" },
          { value: "it", title: "Italiano" },
          { value: "pt_BR", title: "Português (Brasil)" },
          { value: "ar", title: "العربية" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light", locale: "en" },
  decorators: [
    (story, context) => {
      document.documentElement.dataset.theme = context.globals.theme as string;
      (i18n as unknown as { setLocale: (locale: string) => void }).setLocale(context.globals.locale as string);
      applyLocale(document.documentElement, i18n.t("meta.lang"), i18n.t("meta.dir"));

      return story();
    },
  ],
  parameters: {
    layout: "centered",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
