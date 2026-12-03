import { invariant } from "@eoussama/core";
import { mount } from "svelte";

import { applyLocale } from "~/lib/direction";
import { i18n, loadCachedLocale } from "~/lib/i18n";
import { applyCachedTheme } from "~/lib/theme";

import Import from "./Import.svelte";

import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/700.css";
import "~/style/main.scss";



const target = document.getElementById("app");

invariant(target, "Import root element #app is missing.");

// The scheme picked in the popup, so the page matches it.
applyCachedTheme(document.documentElement, globalThis.localStorage);

/**
 * Draws the page, in the language picked in the popup, as it's kept there.
 *
 * @returns Once drawn.
 */
async function start(): Promise<void> {
  await loadCachedLocale(globalThis.localStorage);
  // The language of the messages shown, and the way it runs: right to left in Arabic.
  applyLocale(document.documentElement, i18n.t("meta.lang"), i18n.t("meta.dir"));
  mount(Import, { target: target! });
}

void start();
