import { invariant } from "@eoussama/core";
import { mount } from "svelte";
import { i18n } from "#i18n";

import { applyLocale } from "~/lib/direction";
import { isMobile } from "~/lib/platform";
import { applyCachedTheme } from "~/lib/theme";

import App from "./App.svelte";

import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/700.css";
import "~/style/main.scss";



const target = document.getElementById("app");

invariant(target, "Popup root element #app is missing.");

// The last scheme picked, before the first frame, so the popup doesn't flash light then dark.
applyCachedTheme(document.documentElement, globalThis.localStorage);
// The language of the messages shown, and the way it runs: right to left in Arabic.
applyLocale(document.documentElement, i18n.t("meta.lang"), i18n.t("meta.dir"));
// On a phone, the popup takes the whole screen rather than its fixed frame.
document.documentElement.classList.toggle("popup--mobile", isMobile(navigator));

export default mount(App, { target });
