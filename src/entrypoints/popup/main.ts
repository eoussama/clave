import { invariant } from "@eoussama/core";
import { mount } from "svelte";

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
// On a phone, the popup takes the whole screen rather than its fixed frame.
document.documentElement.classList.toggle("popup--mobile", isMobile(navigator));

export default mount(App, { target });
